/**
 * LinkedIn Media Upload Helper
 *
 * Handles the two-step image upload process for LinkedIn's UGC Posts API:
 * 1. Register upload → get upload URL + asset URN
 * 2. Upload binary to the upload URL
 * 3. Return asset URN for use in post payload
 */

interface MediaData {
  type: 'image' | 'video' | 'document' | 'article';
  url: string;
  title?: string;
  description?: string;
  thumbnail?: string;
}

interface ShareContent {
  shareCommentary: { text: string };
  shareMediaCategory: 'NONE' | 'ARTICLE' | 'IMAGE';
  media?: Array<{
    status: 'READY';
    description?: { text: string };
    originalUrl?: string;
    title?: { text: string };
    thumbnails?: Array<{ url: string }>;
    media?: string;
  }>;
}

/**
 * Upload an image to LinkedIn and return the asset URN
 */
async function uploadImageToLinkedIn(
  accessToken: string,
  authorUrn: string,
  base64DataUrl: string
): Promise<string> {
  // Extract binary data from base64 data URL
  const matches = base64DataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!matches) {
    throw new Error('Invalid base64 data URL');
  }

  const mimeType = matches[1];
  const base64Data = matches[2];
  const binaryData = Buffer.from(base64Data, 'base64');

  // Step 1: Register the upload
  const registerResponse = await fetch(
    'https://api.linkedin.com/v2/assets?action=registerUpload',
    {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        registerUploadRequest: {
          recipes: ['urn:li:digitalmediaRecipe:feedshare-image'],
          owner: authorUrn,
          serviceRelationships: [
            {
              relationshipType: 'OWNER',
              identifier: 'urn:li:userGeneratedContent',
            },
          ],
        },
      }),
    }
  );

  if (!registerResponse.ok) {
    const errorText = await registerResponse.text();
    throw new Error(`Failed to register image upload: ${registerResponse.status} ${errorText}`);
  }

  const registerData = await registerResponse.json();
  const uploadUrl =
    registerData.value?.uploadMechanism?.[
      'com.linkedin.digitalmedia.uploading.MediaUploadHttpRequest'
    ]?.uploadUrl;
  const asset = registerData.value?.asset;

  if (!uploadUrl || !asset) {
    throw new Error('Invalid upload registration response');
  }

  // Step 2: Upload the binary image
  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': mimeType,
    },
    body: binaryData,
  });

  if (!uploadResponse.ok) {
    throw new Error(`Failed to upload image: ${uploadResponse.status}`);
  }

  return asset;
}

/**
 * Build the shareContent for a LinkedIn post based on media type
 */
export async function buildLinkedInShareContent(
  accessToken: string,
  authorUrn: string,
  text: string,
  media: MediaData | null
): Promise<ShareContent> {
  if (!media) {
    return {
      shareCommentary: { text },
      shareMediaCategory: 'NONE',
    };
  }

  switch (media.type) {
    case 'image': {
      try {
        const assetUrn = await uploadImageToLinkedIn(accessToken, authorUrn, media.url);
        return {
          shareCommentary: { text },
          shareMediaCategory: 'IMAGE',
          media: [
            {
              status: 'READY',
              description: media.description ? { text: media.description } : undefined,
              title: media.title ? { text: media.title } : undefined,
              media: assetUrn,
            },
          ],
        };
      } catch (error) {
        console.error('[LinkedIn Media] Image upload failed, falling back to text-only:', error);
        return {
          shareCommentary: { text },
          shareMediaCategory: 'NONE',
        };
      }
    }

    case 'article': {
      return {
        shareCommentary: { text },
        shareMediaCategory: 'ARTICLE',
        media: [
          {
            status: 'READY',
            description: media.description ? { text: media.description } : { text: '' },
            originalUrl: media.url,
            title: media.title ? { text: media.title } : { text: '' },
          },
        ],
      };
    }

    case 'video': {
      // Video requires a different upload flow via /v2/videos API
      // Fall back to posting the video URL as an article link for now
      console.warn('[LinkedIn Media] Native video upload not yet supported, posting as link');
      return {
        shareCommentary: { text },
        shareMediaCategory: 'ARTICLE',
        media: [
          {
            status: 'READY',
            description: media.description ? { text: media.description } : { text: '' },
            originalUrl: media.url,
            title: media.title ? { text: media.title || 'Video' } : { text: 'Video' },
          },
        ],
      };
    }

    case 'document': {
      return {
        shareCommentary: { text },
        shareMediaCategory: 'ARTICLE',
        media: [
          {
            status: 'READY',
            description: media.description ? { text: media.description } : { text: '' },
            originalUrl: media.url,
            title: media.title ? { text: media.title || 'Document' } : { text: 'Document' },
          },
        ],
      };
    }

    default:
      return {
        shareCommentary: { text },
        shareMediaCategory: 'NONE',
      };
  }
}

