import { sendNotification } from "web-push";
const hosts = new Set([
  "fcm.googleapis.com",
  "updates.push.services.mozilla.com",
  "updates-autopush.stage.mozaws.net",
  "web.push.apple.com",
  "wns2-par02p.notify.windows.com",
]);
export function allowedEndpoint(endpoint: string) {
  try {
    const uri = new URL(endpoint);
    return (
      uri.protocol === "https:" &&
      !uri.port &&
      !uri.username &&
      !uri.password &&
      (hosts.has(uri.hostname) ||
        uri.hostname.endsWith(".push.apple.com") ||
        uri.hostname.endsWith(".notify.windows.com"))
    );
  } catch {
    return false;
  }
}
export async function sendPush(
  device: { endpoint: string; p256dh: string; auth_key: string },
  payload: { title: string; body: string; url: string; tag?: string },
) {
  if (!allowedEndpoint(device.endpoint))
    throw new Error("Endpoint tidak didukung.");
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
    privateKey = process.env.VAPID_PRIVATE_KEY,
    subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject)
    throw new Error("VAPID belum dikonfigurasi.");
  return sendNotification(
    {
      endpoint: device.endpoint,
      keys: { p256dh: device.p256dh, auth: device.auth_key },
    },
    JSON.stringify(payload),
    {
      TTL: 900,
      timeout: 6500,
      vapidDetails: { subject, publicKey, privateKey },
    },
  );
}
