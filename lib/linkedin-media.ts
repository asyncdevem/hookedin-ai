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
  imageUrl: string
): Promise<string> {
  let binaryData: Buffer;
  let mimeType: string;

  // Check if it's a base64 data URL or an HTTPS URL
  if (imageUrl.startsWith('data:')) {
    // Extract binary data from base64 data URL
    const matches = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!matches) {
      throw new Error('Invalid base64 data URL');
    }
    mimeType = matches[1];
    const base64Data = matches[2];
    binaryData = Buffer.from(base64Data, 'base64');
  } else if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    // Fetch the image from the URL
    console.log('[LinkedIn Media] Fetching image from URL:', imageUrl);
    
    // Check if it's an S3 URL from our bucket
    const isS3Url = imageUrl.includes('t3.storage.dev') || imageUrl.includes(process.env.S3_BUCKET || '');
    
    if (isS3Url) {
      // Use authenticated S3 request
      console.log('[LinkedIn Media] Detected S3 URL, using authenticated fetch');
      try {
        // Import S3 client for authenticated access
        const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
        
        const s3Client = new S3Client({
          region: process.env.S3_REGION || 'auto',
          endpoint: process.env.S3_ENDPOINT,
          credentials: {
            accessKeyId: process.env.S3_ACCESS_KEY_ID!,
            secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
          },
        });
        
        // Extract bucket and key from URL
        const url = new URL(imageUrl);
        const pathParts = url.pathname.split('/').filter(p => p);
        const bucket = pathParts[0]; // First part is bucket name
        const key = pathParts.slice(1).join('/'); // Rest is the object key
        
        console.log('[LinkedIn Media] S3 details:', { bucket, key });
        
        const command = new GetObjectCommand({
          Bucket: bucket,
          Key: key,
        });
        
        const response = await s3Client.send(command);
        
        // Get content type
        mimeType = response.ContentType || 'image/jpeg';
        
        // Convert stream to buffer
        const chunks: Uint8Array[] = [];
        if (response.Body) {
          for await (const chunk of response.Body as any) {
            chunks.push(chunk);
          }
        }
        binaryData = Buffer.concat(chunks);
        
        // Validate and correct MIME type based on actual file content
        const fileSignature = binaryData.slice(0, 12);
        const isPNG = fileSignature[0] === 0x89 && fileSignature[1] === 0x50 && fileSignature[2] === 0x4E && fileSignature[3] === 0x47;
        const isJPEG = fileSignature[0] === 0xFF && fileSignature[1] === 0xD8 && fileSignature[2] === 0xFF;
        const isGIF = fileSignature[0] === 0x47 && fileSignature[1] === 0x49 && fileSignature[2] === 0x46;
        
        if (isPNG) mimeType = 'image/png';
        else if (isJPEG) mimeType = 'image/jpeg';
        else if (isGIF) {
          mimeType = 'image/gif';
          console.warn('[LinkedIn Media] ⚠️  GIF detected - LinkedIn may display as static image or have processing delays');
        }
        
        console.log('[LinkedIn Media] S3 image fetched successfully:', {
          size: binaryData.length,
          mimeType,
          detectedFormat: isPNG ? 'PNG' : isJPEG ? 'JPEG' : isGIF ? 'GIF' : 'Unknown',
        });
      } catch (s3Error) {
        console.error('[LinkedIn Media] S3 fetch failed:', s3Error);
        throw new Error(`Failed to fetch image from S3: ${s3Error instanceof Error ? s3Error.message : 'Unknown error'}`);
      }
    } else {
      // Regular HTTP fetch for external URLs
      const imageResponse = await fetch(imageUrl);
      if (!imageResponse.ok) {
        throw new Error(`Failed to fetch image from URL: ${imageResponse.status}`);
      }
      
      // Get content type from response headers
      mimeType = imageResponse.headers.get('content-type') || 'image/jpeg';
      
      // Convert response to buffer
      const arrayBuffer = await imageResponse.arrayBuffer();
      binaryData = Buffer.from(arrayBuffer);
      
      console.log('[LinkedIn Media] Image fetched successfully:', {
        size: binaryData.length,
        mimeType,
      });
    }
  } else {
    throw new Error('Invalid image URL format. Must be base64 data URL or HTTPS URL');
  }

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

  console.log('[LinkedIn Media] Uploading to LinkedIn:', { uploadUrl, asset });

  // Step 2: Upload the binary image
  const uploadResponse = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': mimeType,
      'Content-Length': binaryData.length.toString(),
    },
    body: new Uint8Array(binaryData),
  });

  if (!uploadResponse.ok) {
    const errorText = await uploadResponse.text();
    throw new Error(`Failed to upload image: ${uploadResponse.status} ${errorText}`);
  }

  console.log('[LinkedIn Media] ✅ Image uploaded successfully to LinkedIn');
  console.log('[LinkedIn Media] Upload response status:', uploadResponse.status);
  console.log('[LinkedIn Media] Asset URN:', asset);
  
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

