import { OAuth2Provider } from '@convex-dev/auth/providers/OAuth2';

// Qwen OAuth2 provider configuration
export const Qwen = OAuth2Provider({
  name: 'qwen',
  issuer: 'https://portal.qwen.ai',
  authorizationEndpoint: 'https://portal.qwen.ai/oauth/authorize',
  tokenEndpoint: 'https://portal.qwen.ai/oauth/token',
  userinfoEndpoint: 'https://portal.qwen.ai/api/v1/userinfo',
  scope: 'openid profile email',
  claims: {
    id: 'sub',
    name: 'name',
    email: 'email',
    avatar: 'picture',
  },
  },
});
