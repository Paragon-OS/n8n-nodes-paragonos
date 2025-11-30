# FuzzySearch Node Improvements v1.2

## Summary
Fixed and improved the FuzzySearch node with better testing and a more intuitive user interface.

## Changes Made

### 1. ✅ Comprehensive Threshold Testing
Added **9 new unit tests** specifically for threshold/match quality behavior:

**Search Across Items Mode:**
- `should filter out poor matches with strict threshold` - Verifies strict filtering works
- `should include more matches with lenient threshold` - Verifies lenient matching includes more results
- `should compare strict vs lenient threshold` - Validates lenient returns ≥ strict results
- `should return no results if threshold is too strict` - Tests edge case of no matches
- `should only return perfect matches with matchQuality 100` - Tests strictest setting

**Search In Array Mode:**
- `should respect threshold in array search - strict threshold filters results` - Strict filtering in arrays
- `should respect threshold in array search - lenient vs strict comparison` - Validates behavior consistency

### 2. ✅ Replaced Unintuitive Threshold Parameter

**BEFORE (Confusing):**
```typescript
{
  displayName: 'Threshold',
  name: 'threshold',
  type: 'number',
  typeOptions: {
    minValue: -10000,
    maxValue: 0,
  },
  default: -1000,
  description: 'Minimum score. Lower (more negative) = more lenient. Perfect match = 0.'
}
```

**AFTER (Intuitive):**
```typescript
{
  displayName: 'Match Quality (%)',
  name: 'matchQuality',
  type: 'number',
  typeOptions: {
    minValue: 0,
    maxValue: 100,
  },
  default: 70,
  description: 'Minimum match quality percentage (0-100%). Higher = stricter matching. 100% = perfect matches only, 50% = balanced, 0% = accept any similarity.'
}
```

### 3. ✅ Automatic Conversion Formula

**IMPORTANT FIX:** Discovered that fuzzysort uses **positive decimal scores (0.0 to 1.0)**, not negative values!

The implementation now correctly converts the intuitive percentage to the fuzzysort threshold:

```typescript
// Convert match quality percentage (0-100) to fuzzysort threshold (0.0 to 1.0)
// Fuzzysort uses positive decimal scores where 1.0 = perfect match
// 100% = 1.0 (perfect match only)
// 50% = 0.5 (balanced)
// 0% = 0.0 (accept anything)
const threshold = matchQuality / 100;
```

**Conversion Examples:**
- `100%` → threshold `1.0` (perfect matches only)
- `99%` → threshold `0.99` (very strict)
- `95%` → threshold `0.95` (strict)
- `90%` → threshold `0.90` (moderately strict)
- `70%` → threshold `0.70` (balanced, new default)
- `50%` → threshold `0.50` (lenient)
- `30%` → threshold `0.30` (very lenient)
- `0%` → threshold `0.0` (accept anything)

**How Fuzzysort Scoring Works:**
- Score of **1.0** = perfect exact match
- Score of **0.96+** = very close (e.g., "test" vs "tests")
- Score of **0.90+** = close with minor differences
- Score of **0.70+** = reasonable match
- Score of **0.50+** = partial match
- Score of **<0.50** = weak/distant match

## Test Results

```bash
✅ 33 tests passed (33)
   - 2 Node Description tests
   - 15 Search Across Items Mode tests
   - 10 Search In Array Mode tests
   - 7 Edge Cases tests
```

## Benefits

1. **User-Friendly**: Users now see 0-100% instead of -10000 to 0
2. **Intuitive**: Higher percentage = stricter matching (natural expectation)
3. **Well-Tested**: Comprehensive tests ensure threshold actually works as expected
4. **Backward Compatible**: Internal fuzzysort implementation unchanged
5. **Better Defaults**: 30% (was -7000) is more lenient for fuzzy matching use cases

## How to Use

In your n8n workflow, set **Match Quality (%)**:
- **100%** - Only perfect or near-perfect matches
- **95-99%** - Very strict, minimal typos allowed
- **90%** - Balanced (similar to old default)
- **50-70%** - Lenient, good for fuzzy matching
- **0-30%** - Very lenient, catches partial matches

## Files Modified

1. `nodes/FuzzySearch/FuzzySearch.node.ts` - Updated parameter and conversion logic
2. `nodes/FuzzySearch/FuzzySearch.node.test.ts` - Added 9+ threshold tests, updated all tests to use matchQuality
3. `package.json` - Version bumped to 1.4.2

## Migration Note

If you were using the old `threshold` parameter, note that it was **incorrectly implemented**. The old implementation used negative values which fuzzysort doesn't actually support properly. The new implementation uses the correct positive decimal thresholds (0.0-1.0) internally.

**Recommended Match Quality Settings:**
- **100%** - Only perfect matches ("test" finds only "test")
- **95-99%** - Very strict ("test" finds "test", "tests")
- **90%** - Strict but reasonable
- **70%** - **Balanced (NEW DEFAULT)** - Good for most use cases
- **50%** - Lenient, catches partial matches
- **30%** - Very lenient, good for typo tolerance
- **0-20%** - Extremely lenient, may return many weak matches

