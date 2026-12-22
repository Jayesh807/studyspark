import { createPageMetadata } from "@/lib/seo/metadata";
import { FeaturesPage } from "@/components/features/features-page";

const description = "Explore StudySparks planning and revision features, plus free tools for PDFs, image compression, passport photos, exam signatures and QR codes.";

export const metadata = createPageMetadata({
  title: "Student Features & Free Tools",
  path: "/features",
  description,
  image: "/icon-512.png",
});

export default function FeaturesRoute() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "StudySpark Features",
            description,
            url: "https://studysparks.cloud/features",
          }),
        }}
      />
      <FeaturesPage />
    </>
  );
}
