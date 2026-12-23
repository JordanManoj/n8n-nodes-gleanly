import {
	NodeApiError,
	NodeConnectionTypes,
	NodeOperationError,
	sleep,
	type IDataObject,
	type IExecuteFunctions,
	type IHttpRequestMethods,
	type IHttpRequestOptions,
	type INodeExecutionData,
	type INodeProperties,
	type INodeType,
	type INodeTypeDescription,
	type JsonObject,
} from 'n8n-workflow';

const show = (...operation: string[]) => ({ show: { operation } });

const readOptions: INodeProperties[] = [
	{
		displayName: 'Full Page',
		name: 'fullPage',
		type: 'boolean',
		default: false,
		description:
			'Whether to keep menus, sidebars and footers too (by default only the main content)',
	},
	{
		displayName: 'Include Blocks',
		name: 'includeBlocks',
		type: 'boolean',
		default: false,
		description:
			'Whether to add every block (heading, paragraph, table) with where it came from: page DOM path, or PDF page and box',
	},
	{
		displayName: 'Include Comments',
		name: 'includeComments',
		type: 'boolean',
		default: false,
		description: "Whether to append the page's reader comments",
	},
	{
		displayName: 'Include References',
		name: 'includeReferences',
		type: 'boolean',
		default: false,
		description: 'Whether to keep footnote and reference lists',
	},
	{
		displayName: 'Max Characters',
		name: 'maxChars',
		type: 'number',
		typeOptions: { minValue: 200, maxValue: 200000 },
		default: 40000,
		description: 'Cap on the Markdown returned; longer text is cut and marked as truncated',
	},
];

export class Gleanly implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'gleanly',
		name: 'gleanly',
		icon: { light: 'file:../../icons/gleanly.svg', dark: 'file:../../icons/gleanly.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description:
			'Web pages, PDFs and scans as clean Markdown with a quality score and an AI-use verdict; web search and site crawls',
		defaults: { name: 'gleanly' },
		usableAsTool: true,
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		credentials: [{ name: 'gleanlyApi', required: true }],
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				default: 'load',
				options: [
					{
						name: 'Crawl Site',
						value: 'crawl',
						description: 'Read the pages of a site or section, one item per page',
						action: 'Crawl a site',
					},
					{
						name: 'Map Site',
						value: 'map',
						description: "List a site's page URLs (sitemaps and links) without reading them",
						action: 'Map a site',
					},
					{
						name: 'Read File',
						value: 'readFile',
						description:
							'Read a PDF, scan, photo, HTML or text file from a binary property (OCR for scans)',
						action: 'Read a file',
					},
					{
						name: 'Read Page',
						value: 'load',
						description: 'Read one web page or online PDF as clean Markdown',
						action: 'Read a web page',
					},
					{
						name: 'Search Web',
						value: 'search',
						description: 'Search the web; every result is read and scored',
						action: 'Search the web',
					},
				],
			},

			// Read Page / Crawl / Map
			{
				displayName: 'URL',
				name: 'url',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'https://example.com/article',
				displayOptions: show('load', 'crawl', 'map'),
			},

			// Read File
			{
				displayName: 'Input Binary Field',
				name: 'binaryPropertyName',
				type: 'string',
				required: true,
				default: 'data',
				description: 'The name of the binary property that holds the file',
				displayOptions: show('readFile'),
			},

			// Search
			{
				displayName: 'Query',
				name: 'query',
				type: 'string',
				required: true,
				default: '',
				placeholder: 'how do tide pools form',
				displayOptions: show('search'),
			},
			{
				displayName: 'Max Results',
				name: 'maxResults',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 20 },
				required: true,
				default: 5,
				description: 'Max number of results to return',
				displayOptions: show('search'),
			},

			// Crawl
			{
				displayName: 'Max Pages',
				name: 'maxPages',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 100 },
				required: true,
				default: 10,
				displayOptions: show('crawl'),
			},
			{
				displayName: 'Max Depth',
				name: 'maxDepth',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 10 },
				required: true,
				default: 2,
				description: 'How many links away from the start URL to go',
				displayOptions: show('crawl'),
			},

			// Map
			{
				displayName: 'Limit',
				name: 'mapLimit',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 5000 },
				required: true,
				default: 200,
				description: 'Max number of results to return',
				displayOptions: show('map'),
			},

			{
				displayName: 'Split Into Items',
				name: 'split',
				type: 'boolean',
				required: true,
				default: true,
				description:
					'Whether to output one item per result, page or URL (off: one item with the whole answer)',
				displayOptions: show('search', 'crawl', 'map'),
			},

			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: show('load', 'readFile'),
				options: readOptions,
			},
			{
				displayName: 'Options',
				name: 'searchOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: show('search'),
				options: [
					{
						displayName: 'Backends',
						name: 'backends',
						type: 'string',
						default: '',
						placeholder: 'searxng, wikipedia',
						description:
							'Comma-separated search backends; empty: every backend the server has (Wikipedia without keys, SearXNG and Brave when set up)',
					},
					{
						displayName: 'Exclude Disallowed',
						name: 'excludeDisallowed',
						type: 'boolean',
						default: false,
						description: 'Whether to drop pages whose owners opt out of AI use',
					},
					{
						displayName: 'Max Characters per Result',
						name: 'maxCharsPerResult',
						type: 'number',
						typeOptions: { minValue: 200, maxValue: 200000 },
						default: 4000,
					},
				],
			},
			{
				displayName: 'Options',
				name: 'crawlOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: show('crawl'),
				options: [
					{
						displayName: 'Entire Site',
						name: 'entireSite',
						type: 'boolean',
						default: false,
						description: "Whether to leave the start URL's path (by default only pages under it)",
					},
					{
						displayName: 'Exclude Paths',
						name: 'exclude',
						type: 'string',
						default: '',
						placeholder: '/tag/, /login',
						description: 'Comma-separated path patterns (regular expressions) to skip',
					},
					{
						displayName: 'Include Paths',
						name: 'include',
						type: 'string',
						default: '',
						placeholder: '/docs/',
						description: 'Comma-separated path patterns (regular expressions) to keep',
					},
					{
						displayName: 'Max Characters per Page',
						name: 'maxCharsPerPage',
						type: 'number',
						typeOptions: { minValue: 200, maxValue: 200000 },
						default: 6000,
					},
					{
						displayName: 'Max Wait (Minutes)',
						name: 'maxWait',
						type: 'number',
						typeOptions: { minValue: 1, maxValue: 120 },
						default: 30,
						description: 'Stop waiting for the crawl after this long',
					},
				],
			},
			{
				displayName: 'Options',
				name: 'mapOptions',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				displayOptions: show('map'),
				options: [
					{
						displayName: 'Search',
						name: 'search',
						type: 'string',
						default: '',
						description: 'Keep only URLs that contain this text',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		const credentials = await this.getCredentials('gleanlyApi');
		const base = String(credentials.baseUrl || '').replace(/\/+$/, '');

		const call = async (
			method: IHttpRequestMethods,
			path: string,
			extra: Partial<IHttpRequestOptions> = {},
			itemIndex = 0,
		): Promise<IDataObject> => {
			try {
				const res = (await this.helpers.httpRequestWithAuthentication.call(this, 'gleanlyApi', {
					method,
					url: base + path,
					json: true,
					timeout: 600000,
					...extra,
				})) as IDataObject | string;
				return typeof res === 'string' ? (JSON.parse(res) as IDataObject) : res;
			} catch (error) {
				// gleanly answers {"error": "RobotsDisallowed", "detail": "..."}: show its words
				type Res = { response?: { body?: unknown; data?: unknown } };
				const e = error as Res & { cause?: Res };
				const res = e.cause?.response ?? e.response;
				let raw = res?.data ?? res?.body;
				if (typeof raw === 'string') {
					try {
						raw = JSON.parse(raw);
					} catch {
						raw = undefined;
					}
				}
				const info = (raw ?? {}) as IDataObject;
				const detail = typeof info.detail === 'string' ? info.detail : undefined;
				throw new NodeApiError(this.getNode(), error as JsonObject, {
					itemIndex,
					message: detail ? `gleanly: ${String(info.error ?? 'error')}` : undefined,
					description: detail,
				});
			}
		};

		const list = (value: unknown): string[] | undefined => {
			const parts = String(value ?? '')
				.split(',')
				.map((s) => s.trim())
				.filter(Boolean);
			return parts.length ? parts : undefined;
		};

		const push = (data: IDataObject | IDataObject[], i: number) => {
			for (const json of Array.isArray(data) ? data : [data]) {
				out.push({ json, pairedItem: { item: i } });
			}
		};

		for (let i = 0; i < items.length; i++) {
			try {
				const operation = this.getNodeParameter('operation', i) as string;

				if (operation === 'load' || operation === 'readFile') {
					const o = this.getNodeParameter('options', i, {}) as IDataObject;
					const flags = {
						full_page: o.fullPage ?? false,
						include_blocks: o.includeBlocks ?? false,
						include_comments: o.includeComments ?? false,
						include_references: o.includeReferences ?? false,
						max_chars: o.maxChars ?? 40000,
					};
					if (operation === 'load') {
						const source = this.getNodeParameter('url', i) as string;
						push(await call('POST', '/v1/load', { body: { source, ...flags } }, i), i);
					} else {
						const prop = this.getNodeParameter('binaryPropertyName', i) as string;
						const binary = this.helpers.assertBinaryData(i, prop);
						const data = await this.helpers.getBinaryDataBuffer(i, prop);
						const filename = binary.fileName || `file.${binary.fileExtension || 'bin'}`;
						const doc = await call(
							'POST',
							'/v1/load-file',
							{
								qs: { filename, ...flags },
								body: data,
								json: false,
								headers: { 'Content-Type': binary.mimeType || 'application/octet-stream' },
							},
							i,
						);
						push(doc, i);
					}
				} else if (operation === 'search') {
					const o = this.getNodeParameter('searchOptions', i, {}) as IDataObject;
					const res = await call(
						'POST',
						'/v1/search',
						{
							body: {
								query: this.getNodeParameter('query', i) as string,
								max_results: this.getNodeParameter('maxResults', i) as number,
								backends: list(o.backends),
								exclude_disallowed: o.excludeDisallowed ?? false,
								max_chars_per_result: o.maxCharsPerResult ?? 4000,
							},
						},
						i,
					);
					if (this.getNodeParameter('split', i) as boolean) {
						// one flat item per result: the hit's title and snippet, then the read page
						const results = (res.results as IDataObject[]) ?? [];
						push(
							results.map((r) => {
								const hit = (r.hit ?? {}) as IDataObject;
								return {
									title: hit.title,
									url: hit.url,
									snippet: hit.snippet,
									search_score: r.score,
									relevance: r.relevance,
									...((r.document ?? {}) as IDataObject),
									...(r.error ? { error: r.error } : {}),
								};
							}),
							i,
						);
					} else {
						push(res, i);
					}
				} else if (operation === 'map') {
					const o = this.getNodeParameter('mapOptions', i, {}) as IDataObject;
					const res = await call(
						'POST',
						'/v1/map',
						{
							body: {
								url: this.getNodeParameter('url', i) as string,
								limit: this.getNodeParameter('mapLimit', i) as number,
								search: o.search || undefined,
							},
						},
						i,
					);
					if (this.getNodeParameter('split', i) as boolean) {
						push(
							((res.urls as string[]) ?? []).map((url) => ({ url })),
							i,
						);
					} else {
						push(res, i);
					}
				} else if (operation === 'crawl') {
					const o = this.getNodeParameter('crawlOptions', i, {}) as IDataObject;
					const job = await call(
						'POST',
						'/v1/crawl',
						{
							body: {
								url: this.getNodeParameter('url', i) as string,
								limit: this.getNodeParameter('maxPages', i) as number,
								max_depth: this.getNodeParameter('maxDepth', i) as number,
								include: list(o.include),
								exclude: list(o.exclude),
								entire_site: o.entireSite ?? false,
								max_chars_per_page: o.maxCharsPerPage ?? 6000,
							},
						},
						i,
					);
					const deadline = Date.now() + Number(o.maxWait ?? 30) * 60000;
					let res = job;
					while (res.status === 'running') {
						if (Date.now() > deadline) {
							throw new NodeOperationError(
								this.getNode(),
								`The crawl ${String(job.id)} was still running after ${String(o.maxWait ?? 30)} minutes`,
								{ itemIndex: i },
							);
						}
						await sleep(3000);
						res = await call('GET', `/v1/crawl/${String(job.id)}`, {}, i);
					}
					if (res.status === 'failed') {
						throw new NodeOperationError(this.getNode(), String(res.error ?? 'The crawl failed'), {
							itemIndex: i,
						});
					}
					if (this.getNodeParameter('split', i) as boolean) {
						push((res.pages as IDataObject[]) ?? [], i);
					} else {
						push(res, i);
					}
				}
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				const failure =
					error instanceof NodeApiError
						? error
						: new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
				throw failure;
			}
		}
		return [out];
	}
}
