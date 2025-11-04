import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import { type NextRequest, NextResponse } from 'next/server';
import crypto from 'node:crypto';

const execAsync = promisify(exec);

// GitHub Webhook Secret - должен совпадать с настройкой в GitHub
const WEBHOOK_SECRET = process.env.GITHUB_WEBHOOK_SECRET;

/**
 * Verify GitHub webhook signature
 * https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
 */
function verifySignature(payload: string, signature: string): boolean {
  if (!WEBHOOK_SECRET) {
    console.warn('[webhook] GITHUB_WEBHOOK_SECRET not set, skipping verification');
    return true; // В dev режиме можно пропускать
  }

  const hmac = crypto.createHmac('sha256', WEBHOOK_SECRET);
  const digest = `sha256=${hmac.update(payload).digest('hex')}`;

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(digest)
  );
}

/**
 * GitHub Webhook Handler
 * Endpoint: POST /api/deploy/webhook
 *
 * Triggers automatic deployment when push to main branch occurs
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.text();
    const signature = request.headers.get('x-hub-signature-256');

    // Verify webhook signature
    if (signature && !verifySignature(body, signature)) {
      console.error('[webhook] Invalid signature');
      return NextResponse.json(
        { error: 'Invalid signature' },
        { status: 401 }
      );
    }

    const payload = JSON.parse(body);
    const event = request.headers.get('x-github-event');

    console.log(`[webhook] Received event: ${event}`);

    // Only handle push events
    if (event !== 'push') {
      return NextResponse.json({
        message: `Event ${event} ignored`
      });
    }

    // Only deploy on push to main branch
    const ref = payload.ref;
    if (ref !== 'refs/heads/main') {
      console.log(`[webhook] Push to ${ref} ignored, only deploying main branch`);
      return NextResponse.json({
        message: `Push to ${ref} ignored`
      });
    }

    const pusher = payload.pusher?.name || 'unknown';
    const commitMessage = payload.head_commit?.message || 'No message';
    const commitId = payload.head_commit?.id?.substring(0, 7) || 'unknown';

    console.log(`[webhook] Deployment triggered by ${pusher}`);
    console.log(`[webhook] Commit ${commitId}: ${commitMessage}`);

    // Run deployment script in background
    // Используем nohup чтобы процесс продолжал работать после завершения запроса
    const deployScript = '/home/adiom/aurora-2/scripts/auto-deploy.sh';

    // Запускаем скрипт в фоне
    exec(`nohup bash ${deployScript} > /tmp/deploy-${Date.now()}.log 2>&1 &`, (error) => {
      if (error) {
        console.error('[webhook] Failed to start deployment:', error);
      } else {
        console.log('[webhook] Deployment script started successfully');
      }
    });

    return NextResponse.json({
      message: 'Deployment started',
      commit: commitId,
      pusher,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('[webhook] Error processing webhook:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * Health check endpoint
 */
export async function GET() {
  return NextResponse.json({
    status: 'ok',
    message: 'GitHub webhook endpoint is ready',
    webhookSecretConfigured: !!WEBHOOK_SECRET
  });
}
