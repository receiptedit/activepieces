import { PieceAuth } from '@activepieces/pieces-framework';
import { receipteditClient } from './common/client';

export const receipteditAuth = PieceAuth.SecretText({
  displayName: 'API Key',
  description: `The key is free and only needed to make invoice and receipt files. Totals, sales tax, layouts and e-invoice checks work without it.

1. Sign in at [receiptedit.com](https://receiptedit.com) (Google, Microsoft, Apple or email).
2. Open [Account > Developer](https://receiptedit.com/account/developer) and click **Create key**.
3. Copy the key (it starts with \`re_live_\`) and paste it here.

The free plan makes 300 documents a month.`,
  required: true,
  validate: ({ auth }) => receipteditClient.checkKey({ apiKey: auth }),
});
