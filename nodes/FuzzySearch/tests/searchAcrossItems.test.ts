import { describe, it, expect, beforeEach } from 'vitest';
import { FuzzySearch } from '../FuzzySearch.node';
import type { INodeExecutionData } from 'n8n-workflow';
import {
	createMockExecuteFunctions,
	buildSearchAcrossItemsParams,
	TestDataFactory,
} from '../FuzzySearch.test.helpers';

describe('FuzzySearch - Search Across Items Mode', () => {
	let fuzzySearchNode: FuzzySearch;

	beforeEach(() => {
		fuzzySearchNode = new FuzzySearch();
	});

	describe('Basic Search Functionality', () => {
		it('should find exact matches', async () => {
			const inputData = TestDataFactory.users();
			const parameters = buildSearchAcrossItemsParams({
				query: 'John',
				matchQuality: 30,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(2); // John Doe and Bob Johnson
			expect(result[0][0].json.name).toContain('John');
		});

		it('should search specific keys when provided', async () => {
			const inputData = TestDataFactory.products();
			const parameters = buildSearchAcrossItemsParams({
				query: 'Fruit',
				searchKeys: 'category',
				matchQuality: 70,
			});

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

			const parameters = buildSearchAcrossItemsParams({
				query: 'Developer',
				searchKeys: 'name\nrole',
				matchQuality: 70,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(2); // John and Bob
		});

		it('should handle nested keys with dot notation', async () => {
			const inputData = TestDataFactory.nestedUsers();
			const parameters = buildSearchAcrossItemsParams({
				query: 'Alice',
				searchKeys: 'user.name',
				matchQuality: 70,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0]).toHaveLength(1);
			const user = result[0][0].json.user as any;
			expect(user.name).toBe('Alice');
		});
	});

	describe('Threshold/Match Quality', () => {
		it('should filter out poor matches with strict threshold', async () => {
			const inputData = TestDataFactory.programmingLanguages();
			const parameters = buildSearchAcrossItemsParams({
				query: 'JavaScript',
				searchKeys: 'name',
				matchQuality: 98, // Strict
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeGreaterThan(0);
			expect(result[0].length).toBeLessThan(4);
			expect(result[0][0].json.name).toContain('JavaScript');
		});

		it('should include more matches with lenient threshold', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'JavaScript' } },
				{ json: { name: 'JavaScripting' } },
				{ json: { name: 'Java' } },
				{ json: { name: 'Python' } },
			];

			const parameters = buildSearchAcrossItemsParams({
				query: 'JavaScript',
				searchKeys: 'name',
				matchQuality: 50, // Lenient
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeGreaterThanOrEqual(2);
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
			const strictParams = buildSearchAcrossItemsParams({
				query: 'hello',
				searchKeys: 'text',
				matchQuality: 99,
			});
			const strictContext = createMockExecuteFunctions(inputData, strictParams);
			const strictResults = await fuzzySearchNode.execute.call(strictContext);

			// Test lenient threshold
			const lenientParams = buildSearchAcrossItemsParams({
				query: 'hello',
				searchKeys: 'text',
				matchQuality: 50,
			});
			const lenientContext = createMockExecuteFunctions(inputData, lenientParams);
			const lenientResults = await fuzzySearchNode.execute.call(lenientContext);

			expect(strictResults).toHaveLength(1);
			expect(lenientResults).toHaveLength(1);
			expect(lenientResults[0].length).toBeGreaterThanOrEqual(strictResults[0].length);
			expect(strictResults[0].length).toBeGreaterThan(0);
			expect(lenientResults[0].length).toBeGreaterThan(0);
			expect(strictResults[0][0].json.text).toContain('hello');
			expect(lenientResults[0][0].json.text).toContain('hello');
		});

		it('should return no results if threshold is too strict for any match', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'similar word' } },
				{ json: { name: 'close match' } },
				{ json: { name: 'kinda related' } },
			];

			const parameters = buildSearchAcrossItemsParams({
				query: 'exactmatch',
				searchKeys: 'name',
				matchQuality: 100,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBe(0);
		});

		it('should only return perfect matches with matchQuality 100', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { word: 'test' } },
				{ json: { word: 'testing' } },
				{ json: { word: 'tester' } },
				{ json: { word: 'different' } },
			];

			const parameters = buildSearchAcrossItemsParams({
				query: 'test',
				searchKeys: 'word',
				matchQuality: 100,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeGreaterThan(0);
			expect(result[0][0].json.word).toBe('test');
		});
	});

	describe('Limit and Fuzzy Matching', () => {
		it('should respect limit parameter', async () => {
			const inputData = TestDataFactory.testItems(5);
			const parameters = buildSearchAcrossItemsParams({
				query: 'Test',
				matchQuality: 70,
				limit: 2,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeLessThanOrEqual(2);
		});

		it('should handle fuzzy matching', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { text: 'JavaScript is great' } },
				{ json: { text: 'Java is also good' } },
				{ json: { text: 'Python is amazing' } },
			];

			const parameters = buildSearchAcrossItemsParams({
				query: 'Javasript', // Intentional typo
				searchKeys: 'text',
				matchQuality: 30,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0].length).toBeGreaterThan(0);
		});
	});

	describe('Data Preservation', () => {
		it('should respect keepOnlySet parameter', async () => {
			const inputData: INodeExecutionData[] = [
				{ json: { name: 'Test', extra: 'data', more: 'info' } },
			];

			const parameters = buildSearchAcrossItemsParams({
				query: 'Test',
				matchQuality: 50,
				keepOnlySet: true,
			});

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

			const parameters = buildSearchAcrossItemsParams({
				query: 'Test',
				matchQuality: 70,
			});

			const mockContext = createMockExecuteFunctions(inputData, parameters);
			const result = await fuzzySearchNode.execute.call(mockContext);

			expect(result).toHaveLength(1);
			expect(result[0][0].binary).toBeDefined();
			expect(result[0][0].binary?.file).toBeDefined();
		});
	});
});

