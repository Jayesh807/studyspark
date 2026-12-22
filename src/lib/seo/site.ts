export const SITE_URL = "https://studysparks.cloud";
export const SITE_NAME = "StudySpark";
export const SITE_DISPLAY_NAME = "Study Sparks";
export const SITE_DESCRIPTION =
  "Create AI quizzes and study guides from notes and PDFs. Try free tools to compress images, make passport photos, resize signatures and generate QR codes.";

export const SITE_CONTACT_EMAIL = "support@studysparks.cloud";

export function absoluteUrl(path = "/") {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
