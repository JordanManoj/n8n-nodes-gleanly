import type {
	IAuthenticateGeneric,
	Icon,
	ICredentialTestRequest,
	ICredentialType,
	INodeProperties,
} from 'n8n-workflow';

export class GleanlyApi implements ICredentialType {
	name = 'gleanlyApi';

	displayName = 'Gleanly API';

	icon: Icon = { light: 'file:../icons/gleanly.svg', dark: 'file:../icons/gleanly.dark.svg' };

	documentationUrl = 'https://jordanmanoj.github.io/gleanly/docs/guide/server/';

	properties: INodeProperties[] = [
		{
			displayName: 'Server URL',
			name: 'baseUrl',
			type: 'string',
			default: 'http://gleanly:8787',
			placeholder: 'http://127.0.0.1:8787',
			description:
				'Where your gleanly server runs (gleanly serve, or the Docker image). In the same Docker Compose file as n8n: http://gleanly:8787.',
		},
		{
			displayName: 'API Key',
			name: 'apiKey',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			description:
				'The key the server was started with (GLEANLY_API_KEY). Leave empty if the server runs without one.',
		},
	];

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '={{$credentials.apiKey ? "Bearer " + $credentials.apiKey : ""}}',
			},
		},
	};

	// A finished-or-unknown crawl job id: 404 with the right key, 401 with a wrong one.
	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}',
			url: '/v1/crawl/credential-check',
			method: 'GET',
			ignoreHttpStatusErrors: true,
		},
		rules: [
			{
				type: 'responseCode',
				properties: { value: 401, message: 'The server refused the API key.' },
			},
			{
				type: 'responseCode',
				properties: { value: 403, message: 'The server refused the API key.' },
			},
		],
	};
}
