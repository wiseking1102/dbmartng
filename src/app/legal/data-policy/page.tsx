import NDPRPage, { metadata as baseMetadata } from "../ndpr/page";

export const metadata = {
  ...baseMetadata,
  alternates: { canonical: "/legal/ndpr" },
  robots: { index: false, follow: true },
};
export default NDPRPage;
