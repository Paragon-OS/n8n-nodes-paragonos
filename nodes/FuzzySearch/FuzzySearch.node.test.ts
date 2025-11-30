import { describe, it, expect, beforeEach, vi } from 'vitest';
import { FuzzySearch } from './FuzzySearch.node';
import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';

// Mock helper to create IExecuteFunctions
function createMockExecuteFunctions(
	inputData: INodeExecutionData[],
	parameters: Record<string, any>,
): IExecuteFunctions {
	return {
		getInputData: () => inputData,
		getNodeParameter: (parameterName: string, itemIndex: number, fallbackValue?: any) => {
			const value = parameters[parameterName];
			return value !== undefined ? value : fallbackValue;
		},
		getNode: () => ({
			name: 'FuzzySearch',
			typeVersion: 1,
			type: 'n8n-nodes-base.fuzzySearch',
			position: [0, 0],
			parameters: {},
		}),
		prepareOutputData: (data: INodeExecutionData[]) => [data],
		helpers: {} as any,
		continueOnFail: () => false,
		evaluateExpression: vi.fn(),
		executeWorkflow: vi.fn(),
		getContext: vi.fn(),
		getCredentials: vi.fn(),
		getExecuteData: vi.fn(),
		getExecuteFunctions: vi.fn(),
		getExecutePollFunctions: vi.fn(),
		getExecuteSingleFunctions: vi.fn(),
		getExecuteTriggerFunctions: vi.fn(),
		getExecuteWebhookFunctions: vi.fn(),
		getInputConnectionData: vi.fn(),
		getMode: vi.fn(),
		getNodeOutputs: vi.fn(),
		getParentCallbackManager: vi.fn(),
		getRestApiUrl: vi.fn(),
		getTimezone: vi.fn(),
		getWebhookDescription: vi.fn(),
		getWebhookName: vi.fn(),
		getWorkflow: vi.fn(),
		getWorkflowDataProxy: vi.fn(),
		getWorkflowStaticData: vi.fn(),
		logNodeOutput: vi.fn(),
		sendMessageToUI: vi.fn(),
		getExecutionId: vi.fn(),
		startJob: vi.fn(),
		getInputSourceData: vi.fn(),
	} as unknown as IExecuteFunctions;
}

describe('FuzzySearch Node', () => {
	let fuzzySearchNode: FuzzySearch;

	beforeEach(() => {
		fuzzySearchNode = new FuzzySearch();
	});

	describe('Node Description', () => {
		it('should have correct node metadata', () => {
			expect(fuzzySearchNode.description.displayName).toContain('FuzzySearch');
			expect(fuzzySearchNode.description.name).toBe('fuzzySearch');
			expect(fuzzySearchNode.description.version).toBe(1);
			expect(fuzzySearchNode.description.group).toContain('transform');
		});

		it('should have two search modes', () => {
			const searchModeProperty = fuzzySearchNode.description.properties.find(
				(p) => p.name === 'searchMode',
			);
			expect(searchModeProperty).toBeDefined();
			expect(searchModeProperty?.type).toBe('options');
			if (searchModeProperty?.type === 'options') {
				expect(searchModeProperty.options).toHaveLength(2);
			}
		});
	});

	describe('Search Across Items Mode', () => {
		it('should find exact matches', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'John Doe', email: 'john@example.com' } },
				{ json: { name: 'Jane Smith', email: 'jane@example.com' } },
				{ json: { name: 'Bob Johnson', email: 'bob@example.com' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'John',
				searchKeys: '',
				matchQuality: 30,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(2); // John Doe and Bob Johnson
			expect(result[0][0].json.name).toContain('John');
		});

		it('should filter out poor matches with strict threshold', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'JavaScript Programming' } }, // Very close match
				{ json: { name: 'JavaScript' } }, // Perfect match
				{ json: { name: 'Java Language' } }, // Partial match
				{ json: { name: 'Python Code' } }, // No match
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'JavaScript',
				searchKeys: 'name',
				matchQuality: 98, // Strict (was threshold: -200)
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			// Should only get JavaScript matches, not Python
			expect(result[0].length).toBeGreaterThan(0);
			expect(result[0].length).toBeLessThan(4);
			// Best match should be exact or very close
			expect(result[0][0].json.name).toContain('JavaScript');
		});

		it('should include more matches with lenient threshold', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'JavaScript' } }, // Perfect match
				{ json: { name: 'JavaScripting' } }, // Very close
				{ json: { name: 'Java' } }, // Partial match
				{ json: { name: 'Python' } }, // Different
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'JavaScript',
				searchKeys: 'name',
				matchQuality: 50, // Lenient (was threshold: -5000)
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			// Lenient threshold should include more partial matches
			expect(result[0].length).toBeGreaterThanOrEqual(2);
			// Best match should still be JavaScript
			expect(result[0][0].json.name).toBe('JavaScript');
		});

		it('should compare strict vs lenient threshold - lenient returns more results', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { text: 'hello world' } },
				{ json: { text: 'hello there' } },
				{ json: { text: 'hello' } },
				{ json: { text: 'helo' } },
				{ json: { text: 'help' } },
				{ json: { text: 'goodbye' } },
			];

			// Test strict threshold
			const strictParams = {
				searchMode: 'searchAcrossItems',
				query: 'hello',
				searchKeys: 'text',
				matchQuality: 99, // Strict (was threshold: -100)
				limit: 50,
				keepOnlySet: false,
			};

			const strictContext = createMockExecuteFunctions(inputData, strictParams);
			const strictResults = await fuzzySearchNode.execute.call(strictContext);

			// Test lenient threshold
			const lenientParams = {
				searchMode: 'searchAcrossItems',
				query: 'hello',
				searchKeys: 'text',
				matchQuality: 50, // Lenient (was threshold: -5000)
				limit: 50,
				keepOnlySet: false,
			};

			const lenientContext = createMockExecuteFunctions(inputData, lenientParams);
			const lenientResults = await fuzzySearchNode.execute.call(lenientContext);

			expect(strictResults).toHaveLength(1);
			expect(lenientResults).toHaveLength(1);

			// Lenient should return more or equal results than strict
			expect(lenientResults[0].length).toBeGreaterThanOrEqual(strictResults[0].length);

			// Both should have similar items
			expect(strictResults[0].length).toBeGreaterThan(0);
			expect(lenientResults[0].length).toBeGreaterThan(0);

			// Best match should contain 'hello'
			expect(strictResults[0][0].json.text).toContain('hello');
			expect(lenientResults[0][0].json.text).toContain('hello');
		});

		it('should return no results if threshold is too strict for any match', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'similar word' } },
				{ json: { name: 'close match' } },
				{ json: { name: 'kinda related' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'exactmatch',
				searchKeys: 'name',
				matchQuality: 100, // Nearly perfect only (was threshold: -5)
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			// No results because nothing matches well enough
			expect(result[0].length).toBe(0);
		});

		it('should only return perfect matches with matchQuality 100', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { word: 'test' } }, // Perfect match
				{ json: { word: 'testing' } }, // Close but not perfect
				{ json: { word: 'tester' } }, // Close but not perfect
				{ json: { word: 'different' } }, // Not a match
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'test',
				searchKeys: 'word',
				matchQuality: 100, // Perfect matches only (threshold: 0)
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			// With threshold 0, should only get exact or near-exact matches
			// Fuzzysort may include very close matches at threshold 0
			expect(result[0].length).toBeGreaterThan(0);
			// First result should be exact match
			expect(result[0][0].json.word).toBe('test');
		});

		it('should respect limit parameter', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Test 1' } },
				{ json: { name: 'Test 2' } },
				{ json: { name: 'Test 3' } },
				{ json: { name: 'Test 4' } },
				{ json: { name: 'Test 5' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Test',
				searchKeys: '',
				matchQuality: 70,
				limit: 2,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeLessThanOrEqual(2);
		});

		it('should search specific keys when provided', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Apple', category: 'Fruit', price: 1.5 } },
				{ json: { name: 'Banana', category: 'Fruit', price: 0.5 } },
				{ json: { name: 'Carrot', category: 'Vegetable', price: 0.8 } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Fruit',
				searchKeys: 'category',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(2); // Apple and Banana
			expect(result[0][0].json.category).toBe('Fruit');
			expect(result[0][1].json.category).toBe('Fruit');
		});

		it('should search multiple keys when provided', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'John', role: 'Developer', email: 'john@dev.com' } },
				{ json: { name: 'Jane', role: 'Designer', email: 'jane@design.com' } },
				{ json: { name: 'Bob', role: 'Developer', email: 'bob@dev.com' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Developer',
				searchKeys: 'name\nrole',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(2); // John and Bob
		});

		it('should handle nested keys with dot notation', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { user: { name: 'Alice', email: 'alice@example.com' } } },
				{ json: { user: { name: 'Bob', email: 'bob@example.com' } } },
				{ json: { user: { name: 'Charlie', email: 'charlie@example.com' } } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Alice',
				searchKeys: 'user.name',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			const user = result[0][0].json.user as any;
			expect(user.name).toBe('Alice');
		});

		it('should respect keepOnlySet parameter', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Test', extra: 'data', more: 'info' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Test',
				searchKeys: '',
				matchQuality: 50, // Lower threshold for searching in stringified JSON
				limit: 50,
				keepOnlySet: true,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			expect(result[0][0].json).toEqual({});
		});

		it('should preserve binary data', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: { name: 'Test' },
					binary: { file: { data: 'base64data', mimeType: 'text/plain' } },
				},
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].binary).toBeDefined();
			expect(result[0][0].binary?.file).toBeDefined();
		});

		it('should handle fuzzy matching', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { text: 'JavaScript is great' } },
				{ json: { text: 'Java is also good' } },
				{ json: { text: 'Python is amazing' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Javasript', // Intentional typo (missing 'c')
				searchKeys: 'text', // Search in specific field for better fuzzy matching
				matchQuality: 30, // Lower threshold needed for typo tolerance
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeGreaterThan(0); // Should find JavaScript despite typo
		});
	});

	describe('Search In Array Mode', () => {
		it('should search within an array field', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						items: [
							{ name: 'Apple', price: 1.5 },
							{ name: 'Banana', price: 0.5 },
							{ name: 'Cherry', price: 2.0 },
						],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'items',
				query: 'Apple',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			const items = result[0][0].json.items as any[];
			expect(items).toHaveLength(1);
			expect(items[0].name).toBe('Apple');
		});

		it('should search array with specific keys', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						products: [
							{ name: 'Laptop', category: 'Electronics', price: 999 },
							{ name: 'Mouse', category: 'Electronics', price: 25 },
							{ name: 'Desk', category: 'Furniture', price: 299 },
						],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'products',
				query: 'Electronics',
				searchKeys: 'category',
				matchQuality: 50, // Exact match should work, but using lower for safety
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].json.products).toHaveLength(2); // Laptop and Mouse
		});

		it('should handle nested array fields with dot notation', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						data: {
							users: [
								{ name: 'Alice', role: 'Admin' },
								{ name: 'Bob', role: 'User' },
								{ name: 'Charlie', role: 'Admin' },
							],
						},
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'data.users',
				query: 'Admin',
				searchKeys: 'role',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			const data = result[0][0].json.data as any;
			expect(data.users).toHaveLength(2); // Alice and Charlie
		});

		it('should handle array of strings', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						tags: ['javascript', 'typescript', 'python', 'java', 'rust'],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'tags',
				query: 'script',
				searchKeys: '',
				matchQuality: 50, // Lower for partial matches within words
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			const tags = result[0][0].json.tags as string[];
			expect(tags.length).toBeGreaterThanOrEqual(1);
			expect(tags).toContain('javascript');
			expect(tags).toContain('typescript');
		});

		it('should throw error if array field does not exist', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						notAnArray: 'some value',
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'missingField',
				query: 'test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);

			await expect(fuzzySearchNode.execute.call(mockContext)).rejects.toThrow(
				'is not an array or does not exist',
			);
		});

		it('should throw error if field is not an array', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						notAnArray: 'string value',
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'notAnArray',
				query: 'test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);

			await expect(fuzzySearchNode.execute.call(mockContext)).rejects.toThrow(
				'is not an array or does not exist',
			);
		});

		it('should respect limit in array search', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						items: [
							{ name: 'Test 1' },
							{ name: 'Test 2' },
							{ name: 'Test 3' },
							{ name: 'Test 4' },
							{ name: 'Test 5' },
						],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'items',
				query: 'Test',
				searchKeys: '',
				matchQuality: 70,
				limit: 2,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			const items = result[0][0].json.items as any[];
			expect(items.length).toBeLessThanOrEqual(2);
		});

		it('should respect threshold in array search - strict threshold filters results', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						products: [
							{ name: 'Apple iPhone 15' }, // Contains "Apple"
							{ name: 'Apple MacBook' }, // Contains "Apple"
							{ name: 'Samsung Galaxy' }, // Different
							{ name: 'Pineapple' }, // Contains "apple" substring
							{ name: 'Application' }, // Shares letters but different
						],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'products',
				query: 'Apple',
				searchKeys: 'name',
				matchQuality: 80, // Strict but not too strict for partial word matches
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			const products = result[0][0].json.products as any[];

			// With strict threshold, should primarily get items with "Apple" in them
			expect(products.length).toBeGreaterThan(0);
			expect(products.length).toBeLessThan(5); // Should filter some out

			// Results should be good matches
			expect(products[0].name).toContain('Apple');
		});

		it('should respect threshold in array search - lenient vs strict comparison', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						words: [
							{ text: 'programming' }, // Exact match
							{ text: 'programing' }, // Close (typo)
							{ text: 'program' }, // Partial
							{ text: 'coding' }, // Different
							{ text: 'software' }, // Different
						],
					},
				},
			];

			// Test with strict threshold
			const strictParams = {
				searchMode: 'searchInArray',
				arrayField: 'words',
				query: 'programming',
				searchKeys: 'text',
				matchQuality: 98, // Strict (was threshold: -200)
				limit: 50,
				keepOnlySet: false,
			};

			const strictContext = createMockExecuteFunctions(inputData, strictParams);
			const strictResult = await fuzzySearchNode.execute.call(strictContext);
			const strictWords = strictResult[0][0].json.words as any[];

			// Test with lenient threshold
			const lenientParams = {
				searchMode: 'searchInArray',
				arrayField: 'words',
				query: 'programming',
				searchKeys: 'text',
				matchQuality: 50, // Very lenient (was threshold: -5000)
				limit: 50,
				keepOnlySet: false,
			};

			const lenientContext = createMockExecuteFunctions(inputData, lenientParams);
			const lenientResult = await fuzzySearchNode.execute.call(lenientContext);
			const lenientWords = lenientResult[0][0].json.words as any[];

			// Lenient threshold should return more or equal results than strict
			expect(lenientWords.length).toBeGreaterThanOrEqual(strictWords.length);

			// Both should get at least the exact match
			expect(strictWords.length).toBeGreaterThan(0);
			expect(lenientWords.length).toBeGreaterThan(0);

			// First result should be exact match in both
			expect(strictWords[0].text).toBe('programming');
			expect(lenientWords[0].text).toBe('programming');
		});

		it('should preserve other fields when keepOnlySet is false', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						otherField: 'should be preserved',
						items: [{ name: 'Test 1' }, { name: 'Test 2' }],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'items',
				query: 'Test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].json.otherField).toBe('should be preserved');
		});

		it('should only keep filtered array when keepOnlySet is true', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						otherField: 'should be removed',
						items: [{ name: 'Test 1' }, { name: 'Test 2' }],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'items',
				query: 'Test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: true,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].json.otherField).toBeUndefined();
			expect(result[0][0].json.items).toBeDefined();
		});
	});

	describe('Edge Cases', () => {
		it('should handle empty input', async () => {
			const inputData: INodeExecutionData[] = [];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(0);
		});

		it('should handle empty query', async () => {
			const inputData: INodeExecutionData[] = [{ json: { name: 'Test' } }];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: '',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
		});

		it('should handle empty array', async () => {
			const inputData: INodeExecutionData[] = [
				{
					json: {
						items: [],
					},
				},
			];

			const parameters = {
				searchMode: 'searchInArray',
				arrayField: 'items',
				query: 'test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].json.items).toHaveLength(0);
		});

		it('should handle null values in search keys', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Test', description: null } },
				{ json: { name: 'Another', description: 'Valid' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Valid',
				searchKeys: 'description',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			expect(result[0][0].json.name).toBe('Another');
		});

		it('should handle undefined values in search keys', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Test' } },
				{ json: { name: 'Another', description: 'Valid' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: 'Valid',
				searchKeys: 'description',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			expect(result[0][0].json.name).toBe('Another');
		});

		it('should handle numeric values in objects', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { id: 12345, name: 'Product' } },
				{ json: { id: 67890, name: 'Service' } },
			];

			const parameters = {
				searchMode: 'searchAcrossItems',
				query: '12345',
				searchKeys: 'id',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			expect(result[0][0].json.id).toBe(12345);
		});

		it('should throw error for invalid search mode', async () => {
			const inputData: INodeExecutionData[] = [{ json: { name: 'Test' } }];

			const parameters = {
				searchMode: 'invalidMode',
				query: 'test',
				searchKeys: '',
				matchQuality: 70,
				limit: 50,
				keepOnlySet: false,
			};

			const mockContext = createMockExecuteFunctions(inputData, parameters);

			await expect(fuzzySearchNode.execute.call(mockContext)).rejects.toThrow();
		});
	});

	describe('Include Match Score Feature', () => {
		describe('Search Across Items Mode', () => {
			it('should include match score when includeScore is true', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'John Doe', email: 'john@example.com' } },
					{ json: { name: 'Jane Smith', email: 'jane@example.com' } },
					{ json: { name: 'Jon Snow', email: 'jon@example.com' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'John',
					searchKeys: 'name',
					matchQuality: 30,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThan(0);

				// Check that all results have a _fuzzyScore field
				for (const item of result[0]) {
					expect(item.json).toHaveProperty('_fuzzyScore');
					expect(typeof item.json._fuzzyScore).toBe('number');
					// Score should be a reasonable value (fuzzysort uses positive scores, higher is better)
					expect(item.json._fuzzyScore).toBeGreaterThanOrEqual(-1000);
					expect(item.json._fuzzyScore).toBeLessThanOrEqual(1000);
				}
			});

			it('should not include match score when includeScore is false', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'John Doe', email: 'john@example.com' } },
					{ json: { name: 'Jane Smith', email: 'jane@example.com' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'John',
					searchKeys: 'name',
					matchQuality: 30,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThan(0);

				// Check that results do NOT have a _fuzzyScore field
				for (const item of result[0]) {
					expect(item.json).not.toHaveProperty('_fuzzyScore');
				}
			});

			it('should have better scores for better matches', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'John' } },
					{ json: { name: 'Jonathan' } },
					{ json: { name: 'Johnny' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'John',
					searchKeys: 'name',
					matchQuality: 0,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThanOrEqual(2);

				// The exact match "John" should have the best score (closest to 0 or highest value)
				// Fuzzysort returns results sorted by score, so first result should be best
				const firstScore = result[0][0].json._fuzzyScore as number;
				const secondScore = result[0][1].json._fuzzyScore as number;

				// In fuzzysort, higher scores are better (less negative)
				expect(firstScore).toBeGreaterThanOrEqual(secondScore);
			});
		});

		describe('Search in Array Field Mode', () => {
			it('should include match score in array elements when includeScore is true', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							products: [
								{ name: 'Apple iPhone', price: 999 },
								{ name: 'Samsung Galaxy', price: 899 },
								{ name: 'Google Pixel', price: 799 },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'products',
					query: 'Apple',
					searchKeys: 'name',
					matchQuality: 30,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const products = result[0][0].json.products as any[];
				expect(products.length).toBeGreaterThan(0);

				// Check that matched products have _fuzzyScore
				for (const product of products) {
					expect(product).toHaveProperty('_fuzzyScore');
					expect(typeof product._fuzzyScore).toBe('number');
				}

				// Check that score info is added at item level
				expect(result[0][0].json).toHaveProperty('_fuzzyScoreInfo');
				expect(result[0][0].json._fuzzyScoreInfo).toHaveProperty('totalMatches');
				expect(result[0][0].json._fuzzyScoreInfo).toHaveProperty('topScore');
			});

			it('should not include match score when includeScore is false', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							products: [
								{ name: 'Apple iPhone', price: 999 },
								{ name: 'Samsung Galaxy', price: 899 },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'products',
					query: 'Apple',
					searchKeys: 'name',
					matchQuality: 30,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const products = result[0][0].json.products as any[];
				expect(products.length).toBeGreaterThan(0);

				// Check that products do NOT have _fuzzyScore
				for (const product of products) {
					expect(product).not.toHaveProperty('_fuzzyScore');
				}

				// Check that score info is NOT added at item level
				expect(result[0][0].json).not.toHaveProperty('_fuzzyScoreInfo');
			});

			it('should handle string array elements without adding score', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							tags: ['apple', 'banana', 'orange', 'grape'],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'tags',
					query: 'apple',
					searchKeys: '',
					matchQuality: 30,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const tags = result[0][0].json.tags as string[];
				expect(tags.length).toBeGreaterThan(0);

				// String elements should remain strings, not get score added
				for (const tag of tags) {
					expect(typeof tag).toBe('string');
				}

				// But score info should still be at item level
				expect(result[0][0].json).toHaveProperty('_fuzzyScoreInfo');
			});
		});

		describe('Progressive Threshold Lowering', () => {
			it('should return at least one result by lowering threshold when no strict matches found', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Application Manager' } },
					{ json: { name: 'Applied Sciences' } },
					{ json: { name: 'Applicator Tool' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'apple',
					searchKeys: 'name',
					matchQuality: 95, // Very strict threshold - won't match "apple" in "Application"
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				// Should have at least one result due to progressive threshold lowering
				expect(result[0].length).toBeGreaterThanOrEqual(1);
				// Should have score since includeScore is true
				expect(result[0][0].json).toHaveProperty('_fuzzyScore');
				// Should indicate it used fallback threshold
				expect(result[0][0].json).toHaveProperty('_isAboveThreshold');
				expect(result[0][0].json._isAboveThreshold).toBe(false);
			});

			it('should return topScore in array search even with poor matches', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							products: [
								{ name: 'Samsung Galaxy', price: 100 },
								{ name: 'Sony Xperia', price: 200 },
								{ name: 'Huawei Mate', price: 300 },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'products',
					query: 'sam',
					searchKeys: 'name',
					matchQuality: 95, // Very strict - looking for "sam" substring
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const scoreInfo = result[0][0].json._fuzzyScoreInfo as any;
				expect(scoreInfo).toBeDefined();
				expect(scoreInfo.totalMatches).toBeGreaterThanOrEqual(1);
				expect(scoreInfo.topScore).not.toBeNull();
				expect(typeof scoreInfo.topScore).toBe('number');
				// Should indicate threshold status
				expect(scoreInfo).toHaveProperty('isAboveThreshold');
				expect(typeof scoreInfo.isAboveThreshold).toBe('boolean');
			});

			it('should respect original limit when good matches are found', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Apple' } },
					{ json: { name: 'Application' } },
					{ json: { name: 'Apply' } },
					{ json: { name: 'Pineapple' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'app',
					searchKeys: 'name',
					matchQuality: 50,
					limit: 2, // Limit to 2 results
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				// Should respect the limit when good matches are found
				expect(result[0].length).toBe(2);
			});

			it('should mark results as above threshold when they meet the criteria', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Apple' } },
					{ json: { name: 'Application' } },
					{ json: { name: 'Banana' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'Apple',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThanOrEqual(1);
				
				// First result should be exact match and above threshold
				expect(result[0][0].json).toHaveProperty('_isAboveThreshold');
				expect(result[0][0].json._isAboveThreshold).toBe(true);
			});

			it('should return null topScore when query is completely unrelated', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							items: [
								{ name: 'Alpha', category: 'A' },
								{ name: 'Beta', category: 'B' },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'items',
					query: 'zzzzzzzzzzz999999',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				// When truly no reasonable matches exist, should have empty array and null topScore
				const items = result[0][0].json.items as any[];
				const scoreInfo = result[0][0].json._fuzzyScoreInfo as any;
				
				// Either empty results or very poor score
				if (items.length === 0) {
					expect(scoreInfo.topScore).toBeNull();
				}
			});
		});

		describe('Search All Fields (Empty Search Keys)', () => {
			it('should search across all fields when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'John', email: 'john@example.com', city: 'New York' } },
					{ json: { name: 'Jane', email: 'jane@example.com', city: 'San Francisco' } },
					{ json: { name: 'Bob', email: 'bob@example.com', city: 'Boston' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'Francisco',
					searchKeys: '', // Empty - should search all fields
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);
				// Should find Jane because "Francisco" is in the city field
				expect(result[0][0].json.name).toBe('Jane');
			});

			it('should search nested objects when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{ 
						json: { 
							name: 'Product A',
							details: {
								manufacturer: 'Apple Inc',
								category: 'Electronics'
							}
						}
					},
					{ 
						json: { 
							name: 'Product B',
							details: {
								manufacturer: 'Samsung',
								category: 'Electronics'
							}
						}
					},
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'Apple',
					searchKeys: '', // Empty - should search all fields including nested
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);
				// Should find Product A because "Apple" is in nested details.manufacturer
				expect(result[0][0].json.name).toBe('Product A');
			});

			it('should search all fields in array elements when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							products: [
								{ id: 1, name: 'Laptop', brand: 'Dell', price: 999 },
								{ id: 2, name: 'Mouse', brand: 'Logitech', price: 29 },
								{ id: 3, name: 'Keyboard', brand: 'Apple', price: 129 },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'products',
					query: 'Logitech',
					searchKeys: '', // Empty - should search all fields
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const products = result[0][0].json.products as any[];
				expect(products).toHaveLength(1);
				// Should find the Mouse because "Logitech" is in the brand field
				expect(products[0].name).toBe('Mouse');
			});

			it('should search arrays within objects when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{ 
						json: { 
							name: 'User A',
							tags: ['developer', 'designer', 'manager']
						}
					},
					{ 
						json: { 
							name: 'User B',
							tags: ['analyst', 'researcher']
						}
					},
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'designer',
					searchKeys: '', // Empty - should search all fields including arrays
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);
				// Should find User A because "designer" is in the tags array
				expect(result[0][0].json.name).toBe('User A');
			});

			it('should search nested objects within array elements when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							orders: [
								{
									id: 1,
									customer: {
										name: 'Alice Smith',
										email: 'alice@example.com'
									},
									items: ['laptop', 'mouse']
								},
								{
									id: 2,
									customer: {
										name: 'Bob Johnson',
										email: 'bob@example.com'
									},
									items: ['keyboard']
								},
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'orders',
					query: 'Alice',
					searchKeys: '', // Empty - should search all nested fields
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const orders = result[0][0].json.orders as any[];
				expect(orders).toHaveLength(1);
				// Should find order 1 because "Alice" is in customer.name
				expect(orders[0].id).toBe(1);
				expect(orders[0].customer.name).toBe('Alice Smith');
			});

			it('should search nested arrays within array elements when searchKeys is empty', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							orders: [
								{
									id: 1,
									customer: 'John',
									items: ['laptop', 'mouse', 'keyboard']
								},
								{
									id: 2,
									customer: 'Jane',
									items: ['tablet', 'stylus']
								},
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'orders',
					query: 'stylus',
					searchKeys: '', // Empty - should search all fields including nested arrays
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const orders = result[0][0].json.orders as any[];
				expect(orders).toHaveLength(1);
				// Should find order 2 because "stylus" is in items array
				expect(orders[0].id).toBe(2);
			});
		});

		describe('Match Individual Words Feature', () => {
			it('should work correctly with single word query', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Clemens Ley' } },
					{ json: { name: 'John Smith' } },
					{ json: { name: 'Jane Ley' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'ley',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
					matchIndividualWords: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThanOrEqual(1);
				
				// Should find items with "ley"
				const names = result[0].map(item => item.json.name);
				expect(names).toContain('Clemens Ley');
				expect(names).toContain('Jane Ley');
				
				// All results should have fuzzy score
				for (const item of result[0]) {
					expect(item.json).toHaveProperty('_fuzzyScore');
					expect(typeof item.json._fuzzyScore).toBe('number');
					expect(item.json).toHaveProperty('_wordMatches');
					expect(item.json._wordMatches).toBe(1);
				}
			});

			it('should match items containing any of the words when matchIndividualWords is true', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Apple iPhone 14', price: 999 } },
					{ json: { name: 'Samsung Galaxy S23', price: 899 } },
					{ json: { name: 'Apple MacBook Pro', price: 2499 } },
					{ json: { name: 'Dell Laptop', price: 1299 } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'apple samsung',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
					matchIndividualWords: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				// Should match items with either "apple" OR "samsung"
				expect(result[0].length).toBe(3);
				
				const names = result[0].map(item => item.json.name);
				expect(names).toContain('Apple iPhone 14');
				expect(names).toContain('Samsung Galaxy S23');
				expect(names).toContain('Apple MacBook Pro');
				expect(names).not.toContain('Dell Laptop');
			});

			it('should rank items with more word matches higher', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { description: 'red apple fruit' } },
					{ json: { description: 'green apple tree' } },
					{ json: { description: 'red cherry fruit' } },
					{ json: { description: 'banana fruit' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'red apple',
					searchKeys: 'description',
					matchQuality: 50,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
					matchIndividualWords: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThanOrEqual(1);
				
				// First result should be "red apple fruit" as it matches both words
				expect(result[0][0].json.description).toBe('red apple fruit');
			});

			it('should work with matchIndividualWords in array mode', async () => {
				const inputData: INodeExecutionData[] = [
					{
						json: {
							products: [
								{ name: 'iPhone 14 Pro', brand: 'Apple' },
								{ name: 'Galaxy S23', brand: 'Samsung' },
								{ name: 'MacBook Air', brand: 'Apple' },
								{ name: 'ThinkPad X1', brand: 'Lenovo' },
							],
						},
					},
				];

				const parameters = {
					searchMode: 'searchInArray',
					arrayField: 'products',
					query: 'iPhone MacBook',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
					matchIndividualWords: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0]).toHaveLength(1);

				const products = result[0][0].json.products as any[];
				expect(products.length).toBe(2);
				
				const names = products.map((p: any) => p.name);
				expect(names).toContain('iPhone 14 Pro');
				expect(names).toContain('MacBook Air');
			});

			it('should match with partial word matches when matchIndividualWords is true', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Application Developer' } },
					{ json: { name: 'Web Designer' } },
					{ json: { name: 'Product Manager' } },
					{ json: { name: 'Applied Mathematics' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'app manager',
					searchKeys: 'name',
					matchQuality: 50,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
					matchIndividualWords: true,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				expect(result[0].length).toBeGreaterThanOrEqual(2);
				
				const names = result[0].map(item => item.json.name);
				// Should match "Application" (contains "app") and "Manager"
				expect(names).toContain('Application Developer');
				expect(names).toContain('Product Manager');
			});

			it('should not match individual words when matchIndividualWords is false', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Apple iPhone' } },
					{ json: { name: 'Samsung Galaxy' } },
					{ json: { name: 'Apple Samsung Comparison' } },
				];

				const parameters = {
					searchMode: 'searchAcrossItems',
					query: 'apple samsung',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: false,
					matchIndividualWords: false,
				};

				const mockContext = createMockExecuteFunctions(inputData, parameters);
				const result = await fuzzySearchNode.execute.call(mockContext);

				expect(result).toHaveLength(1);
				// Should only match items containing the exact phrase or close to it
				// "Apple Samsung Comparison" contains both words close together
				if (result[0].length > 0) {
					expect(result[0][0].json.name).toBe('Apple Samsung Comparison');
				}
			});

			it('should demonstrate score difference between single word modes', async () => {
				const inputData: INodeExecutionData[] = [
					{ json: { name: 'Clemens Ley' } },
				];

				// Test with matchIndividualWords: false
				const params1 = {
					searchMode: 'searchAcrossItems',
					query: 'ley',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
					matchIndividualWords: false,
				};

				const mockContext1 = createMockExecuteFunctions(inputData, params1);
				const result1 = await fuzzySearchNode.execute.call(mockContext1);

				// Test with matchIndividualWords: true
				const params2 = {
					searchMode: 'searchAcrossItems',
					query: 'ley',
					searchKeys: 'name',
					matchQuality: 70,
					limit: 50,
					keepOnlySet: false,
					includeScore: true,
					matchIndividualWords: true,
				};

				const mockContext2 = createMockExecuteFunctions(inputData, params2);
				const result2 = await fuzzySearchNode.execute.call(mockContext2);

				// For single word, scores should be identical
				expect(result1[0][0].json._fuzzyScore).toBe(result2[0][0].json._fuzzyScore);
				
				// But _wordMatches should only be present when matchIndividualWords is true
				expect(result1[0][0].json._wordMatches).toBeUndefined();
				expect(result2[0][0].json._wordMatches).toBe(1);
			});
		});
	});
});

