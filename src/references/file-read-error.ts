import { StudioRequestError } from '../prompt-repo/prompt-repo-client';

function recovery(error: unknown, source: boolean, origin: string) {
  if (!(error instanceof StudioRequestError)) {
    if (error instanceof SyntaxError)
      return 'Studio received an unreadable response. Check that the browser is connected to the Studio server.';
    if (error instanceof Error && error.message.startsWith('Studio session recovery failed.'))
      return 'Studio could not restore your session. Preserve unsaved work and reopen Studio.';
    return 'Check your connection to the Studio server and reconnect any port forwarding tunnel.';
  }
  switch (error.status) {
    case 502:
      return 'The gateway did not get a valid response from Studio. Try again. If this continues, check that Studio is running and reconnect any port forwarding tunnel.';
    case 504:
      return 'The gateway timed out waiting for Studio. Check the server and any port forwarding tunnel.';
    case 503:
      return 'The Studio service is unavailable. Check that the server is running and try again shortly.';
    case 403:
      if (error.code === 'origin_denied')
        return `Studio blocked ${origin}. Open the address printed by the Studio server or ask the operator to check STUDIO_ALLOWED_ORIGINS.`;
      return source
        ? 'Access denied. Open the local Claude Code import through a direct connection to Studio.'
        : 'Access denied. Check your access to this project.';
    case 409:
      return 'The project changed. Preserve unsaved work, reopen the latest project and select the reference again.';
    case 401:
      return 'Studio could not verify your session. Preserve unsaved work and reopen Studio.';
    case 400:
    case 404:
      return source
        ? 'Check that the original checkout still contains the tracked file and the saved document still references it.'
        : 'Check that the project contains the linked file. Studio can open UTF-8 text files up to 1 MiB.';
    default:
      return 'Check the Studio server and try again. If this continues, share the error details.';
  }
}

/** Only fixed route names and known values belong in the report. Never include a URL query or server message. */
export function fileReadError(
  cause: unknown,
  source?: { fragment?: string },
  surface: 'Graph' | 'Rendered Markdown' = 'Graph',
) {
  const error = cause instanceof Error && cause.cause instanceof StudioRequestError ? cause.cause : cause;
  const address = window.location.origin;
  const action = source ? 'Preview source file' : 'Open project file';
  const status = error instanceof StudioRequestError ? `HTTP ${error.status}` : 'No HTTP status';
  const advice = recovery(error, !!source, address);
  const details = [
    `Prompt Studio · ${surface} · ${action}`,
    `Time: ${new Date().toISOString()}`,
    `GET /__studio/prompt-repo/${source ? 'source-file' : 'file'}`,
    error instanceof StudioRequestError && error.code === 'origin_denied' ? `${status} · origin_denied` : status,
    `Browser address: ${address}`,
    ...(source ? [`Linked heading: ${source.fragment ? 'yes' : 'no'}`] : []),
    `Steps: ${surface} → ${action}`,
    advice,
  ].join('\n');
  const title = source ? 'Source preview failed' : 'Couldn’t open project file';
  return { title: `${title} (${status})`, advice, details };
}
