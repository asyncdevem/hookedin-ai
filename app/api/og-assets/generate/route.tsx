import { ImageResponse } from '@vercel/og';
import { NextRequest } from 'next/server';
import {
  templates,
  type TemplateType,
  type TemplateProps,
} from '@/lib/og-templates/templates';

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    
    // Get design specification from query params
    const designJSON = searchParams.get('design');
    
    if (!designJSON) {
      return new Response('Missing design specification', { status: 400 });
    }

    let design: TemplateProps & { template: TemplateType };
    try {
      design = JSON.parse(decodeURIComponent(designJSON));
    } catch {
      return new Response('Invalid design JSON', { status: 400 });
    }

    // Validate template exists
    const { template, ...templateProps } = design;
    if (!template || !templates[template]) {
      return new Response('Invalid template type', { status: 400 });
    }

    // Get the selected template component
    const TemplateComponent = templates[template];

    // Render the template to image
    return new ImageResponse(
      <TemplateComponent {...templateProps} />,
      {
        width: 1200,
        height: 1200,
      }
    );
  } catch (error) {
    console.error('OG image generation error:', error);
    return new Response('Failed to generate image', { status: 500 });
  }
}
