import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
import { ENV_VARS, API_RESPONSE } from '../../constants';

const requestSchema = z.object({
  resume: z.string().trim().min(1, 'Resume content is required'),
  jobDescription: z.string().trim().min(1, 'Job description is required'),
});

const tailoredSchema = z.object({
  tailoredResume: z.string().min(1),
});

function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

const genAI = new GoogleGenerativeAI(ENV_VARS.GOOGLE_AI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-3.8-flash' });

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          status: API_RESPONSE.ERROR,
          error: 'Invalid request data',
          details: [{ path: 'body', message: 'Request body must be valid JSON' }],
        },
        { status: 400 }
      );
    }

    const validated = requestSchema.safeParse(body);
    if (!validated.success) {
      return NextResponse.json(
        {
          status: API_RESPONSE.ERROR,
          error: 'Invalid request data',
          details: validated.error.issues.map((err) => ({
            path: err.path.join('.'),
            message: err.message,
          })),
        },
        { status: 400 }
      );
    }

    const { resume, jobDescription } = validated.data;
    const prompt = `Tailor this resume to the job description. Keep facts from the resume and rewrite it so the most relevant experience and skills are easy to see.

Job description:
${jobDescription}

Resume:
${resume}

Respond with a JSON object of this shape:
{
  "tailoredResume": "the tailored resume text"
}`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const parsed = tailoredSchema.parse(extractJson(response.text()));

    return NextResponse.json({
      status: API_RESPONSE.SUCCESS,
      tailoredResume: parsed.tailoredResume,
      data: parsed,
    });
  } catch (error) {
    console.error('Error tailoring resume:', error);
    return NextResponse.json(
      {
        status: API_RESPONSE.ERROR,
        error: 'Failed to tailor resume',
      },
      { status: 500 }
    );
  }
}
