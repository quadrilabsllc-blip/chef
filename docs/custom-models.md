# Custom Model Endpoints and Qwen OAuth Integration

This project now supports custom model endpoints in addition to the built-in providers. You can configure various AI models including Qwen and other OpenAI-compatible services. Additionally, you can set up Qwen OAuth for authentication.

## Supported Models

### Built-in Providers
- Anthropic (Claude models)
- OpenAI (GPT models)
- Google (Gemini models)
- xAI (Grok models)
- Amazon Bedrock

### Custom Providers
- **Qwen**: Alibaba's Qwen models accessible via the Qwen portal
- **Custom OpenAI Endpoints**: Any OpenAI-compatible API service

## Configuration

### Environment Variables

#### Qwen API Configuration
```bash
QWEN_API_KEY=your_qwen_api_key
QWEN_BASE_URL=https://portal.qwen.ai/v1
QWEN_MODEL=qwen3-coder-plus
```

#### Custom OpenAI Endpoint Configuration
```bash
CUSTOM_OPENAI_API_KEY=your_custom_api_key
CUSTOM_OPENAI_BASE_URL=https://your-custom-endpoint.com/v1
CUSTOM_OPENAI_MODEL=gpt-4
```

### Adding to .env.local

Create or update your `.env.local` file with the appropriate variables:

```bash
# Qwen API configuration
QWEN_API_KEY=sk-...
QWEN_BASE_URL=https://portal.qwen.ai/v1
QWEN_MODEL=qwen3-coder-plus

# Or custom OpenAI-compatible endpoint
CUSTOM_OPENAI_API_KEY=your-api-key
CUSTOM_OPENAI_BASE_URL=https://your-endpoint.com/v1
CUSTOM_OPENAI_MODEL=your-model-name
```

## Qwen OAuth Integration

To add Qwen OAuth integration to your application (similar to Roocline's OAuth setup):

1. **Register your application with Qwen**:
   - Go to the Qwen Developer Portal (https://portal.qwen.ai)
   - Create a new OAuth application
   - Set your redirect URI to match your application's callback URL

2. **Configure WorkOS Connection**:
   The application uses WorkOS for authentication management. To add Qwen as an OAuth provider:
   
   - Log into your WorkOS dashboard
   - Navigate to Single Sign-On (SSO)
   - Add a new connection for Qwen
   - Enter the client ID, client secret, and other details from your Qwen OAuth app

3. **Update Environment Variables**:
   Add the following to your `.env.local` file:
   ```bash
   # WorkOS configuration for Qwen OAuth
   WORKOS_CLIENT_ID=your_workos_client_id
   WORKOS_API_KEY=your_workos_api_key
   QWEN_OAUTH_CLIENT_ID=your_qwen_oauth_client_id
   QWEN_OAUTH_CLIENT_SECRET=your_qwen_oauth_client_secret
   QWEN_OAUTH_REDIRECT_URI=https://yourdomain.com/api/auth/callback/qwen
   ```

4. **Implementation Details**:
   The application uses WorkOS to manage OAuth connections, which integrates with the existing authentication system. When you set up the Qwen connection in WorkOS, it will appear as an option in the auth flow.

## Usage

### In the UI
Once configured, you'll see additional options in the model selector:
- "Qwen 3 Coder Plus" under the Qwen provider
- "Custom OpenAI Endpoint" under the Custom OpenAI provider

### Programmatic Access
The system automatically detects and uses the configured endpoints when you select these models.

## Implementation Details

The custom endpoint support is implemented using the `@ai-sdk/openai-compatible` provider, which allows integration with any OpenAI-compatible API. This includes:

- Qwen's API at `https://portal.qwen.ai/v1`
- Any third-party OpenAI-compatible service
- Self-hosted models that expose an OpenAI-compatible API (like LocalAI, LiteLLM, etc.)

The authentication system uses WorkOS which manages OAuth flows for various providers including custom ones like Qwen.

## Security Notes

- Store API keys securely in environment variables
- Never commit API keys to version control
- Consider using different keys for development vs production environments
- Regularly rotate API keys for enhanced security
- Ensure your OAuth redirect URLs are properly secured

## Troubleshooting

### Common Issues
1. **Invalid API Key**: Verify your API key is correct and has sufficient permissions
2. **Network Issues**: Check that the configured base URL is accessible
3. **Model Not Found**: Confirm the model name matches what's available on the endpoint
4. **OAuth Configuration**: Ensure your WorkOS connection is properly set up for Qwen

### Testing Connectivity
You can test your configuration by selecting the custom model in the UI and sending a simple prompt.