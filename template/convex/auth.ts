import { convexAuth, getAuthUserId } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";
import { Anonymous } from "@convex-dev/auth/providers/Anonymous";
import { OAuth2Provider } from "@convex-dev/auth/providers/OAuth2";
import { query } from "./_generated/server";

// Qwen OAuth2 provider configuration
const Qwen = OAuth2Provider({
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
});

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password, Anonymous, Qwen],
});

export const loggedInUser = query({
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const user = await ctx.db.get(userId);
    if (!user) {
      return null;
    }
    return user;
  },
});
