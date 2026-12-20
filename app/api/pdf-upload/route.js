import { issueSignedToken } from "@vercel/blob";
import { handleUploadPresigned } from "@vercel/blob/client";
import { getUser } from "@/lib/session";
import { PDF_MAX } from "@/lib/pdfs";

// Hands the admin's browser a short-lived presigned Blob URL so PDFs upload straight to Vercel Blob,
// skipping the ~4.5 MB serverless request body limit. Only admins get one, and only for PDFs up to PDF_MAX.
// Works with the project's OIDC connection (BLOB_STORE_ID on Vercel) or a BLOB_READ_WRITE_TOKEN.
export async function POST(request) {
  const body = await request.json();
  // No upload-completed callback is registered (createBlobPdf records the PDF), so only presign requests are valid.
  if (body?.type !== "blob.generate-presigned-url") return Response.json({ error: "Invalid event type" }, { status: 400 });
  try {
    const result = await handleUploadPresigned({
      body,
      request,
      // The SDK requires a key up front but only uses it to verify upload-completed callbacks, rejected above.
      webhookPublicKey: process.env.BLOB_WEBHOOK_PUBLIC_KEY || "unused",
      getSignedToken: async () => {
        const user = await getUser();
        if (user?.role !== "admin") throw new Error("Not authorized");
        const limits = { allowedContentTypes: ["application/pdf"], maximumSizeInBytes: PDF_MAX, validUntil: Date.now() + 10 * 60 * 1000 };
        return {
          token: await issueSignedToken({ operations: ["put"], ...limits }),
          urlOptions: { ...limits, addRandomSuffix: true },
        };
      },
    });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
