import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { z } from 'zod';
import { ENV_VARS, API_RESPONSE } from '../../constants';

// Validate request body schema
const maxContentLength = Number(ENV_VARS.NEXT_PUBLIC_MAX_CONTENT_LENGTH) || 5000;

const requestSchema = z.object({
  content: z.string().trim().min(1, "Resume content is required").max(maxContentLength, `Resume content must be ${maxContentLength} characters or fewer`)
});

// Validate the LLM response shape so malformed output never reaches the client.
const parsedResumeSchema = z.object({
  summary: z.string(),
  education: z.array(z.object({
    institution: z.string(),
    degree: z.string(),
    field: z.string(),
    dates: z.string(),
    gpa: z.string().optional(),
  })),
  experience: z.array(z.object({
    company: z.string(),
    position: z.string(),
    dates: z.string(),
    responsibilities: z.array(z.string()),
  })),
  skills: z.object({
    technical: z.array(z.string()),
    soft: z.array(z.string()),
  }),
  projects: z.array(z.object({
    name: z.string(),
    description: z.string(),
    technologies: z.array(z.string()),
  })),
});

/** Gemini often wraps JSON in markdown fences; strip them before parsing. */
function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

function decodePdfString(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\r')
    .replace(/\\t/g, '\t')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

function textFromPdf(bytes: Uint8Array): string {
  const raw = new TextDecoder('latin1').decode(bytes);
  const parts: string[] = [];
  const pattern = /\((?:\\.|[^\\)])*\)/g;
  let match = pattern.exec(raw);
  while (match) {
    const decoded = decodePdfString(match[0].slice(1, -1)).trim();
    if (decoded) parts.push(decoded);
    match = pattern.exec(raw);
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (joined.length >= 20) return joined;
  return raw.replace(/[^\x09\x0a\x0d\x20-\x7e]+/g, ' ').replace(/\s+/g, ' ').trim();
}

async function contentFromRequest(request: NextRequest): Promise<{ content?: string; error?: NextResponse }> {
  const contentType = request.headers.get('content-type') || '';
  if (contentType.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return {
        error: NextResponse.json(
          { status: API_RESPONSE.ERROR, error: 'Invalid request data', details: [{ path: 'body', message: 'Request body must be multipart form data' }] },
          { status: 400 }
        ),
      };
    }
    const field = form.get('resume') ?? form.get('file') ?? form.get('content');
    if (typeof field === 'string') {
      return { content: field };
    }
    if (!field || typeof field === 'string') {
      return {
        error: NextResponse.json(
          { status: API_RESPONSE.ERROR, error: 'Invalid request data', details: [{ path: 'resume', message: 'A resume file is required' }] },
          { status: 400 }
        ),
      };
    }
    const file = field as File;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.length === 0) {
      return {
        error: NextResponse.json(
          { status: API_RESPONSE.ERROR, error: 'Invalid request data', details: [{ path: 'resume', message: 'Uploaded file is empty' }] },
          { status: 400 }
        ),
      };
    }
    const name = file.name.toLowerCase();
    const isPdf = file.type === 'application/pdf' || name.endsWith('.pdf') || new TextDecoder('latin1').decode(bytes.slice(0, 5)) === '%PDF-';
    const content = isPdf ? textFromPdf(bytes) : new TextDecoder().decode(bytes);
    return { content };
  }

  try {
    const body = await request.json();
    if (body && typeof body === 'object' && 'content' in body && typeof (body as { content: unknown }).content === 'string') {
      return { content: (body as { content: string }).content };
    }
    return { content: typeof (body as { content?: unknown })?.content === 'string' ? (body as { content: string }).content : undefined };
  } catch {
    return {
      error: NextResponse.json(
        {
          status: API_RESPONSE.ERROR,
          error: 'Invalid request data',
          details: [{ path: 'body', message: 'Request body must be valid JSON' }],
        },
        { status: 400 }
      ),
    };
  }
}

interface Education {
  institution: string;
  degree: string;
  field: string;
  dates: string;
  gpa?: string;
}

interface Experience {
  company: string;
  position: string;
  dates: string;
  responsibilities: string[];
}

interface Skills {
  technical: string[];
  soft: string[];
}

interface Project {
  name: string;
  description: string;
  technologies: string[];
}

interface ParsedResume {
  summary: string;
  education: Education[];
  experience: Experience[];
  skills: Skills;
  projects: Project[];
}

const genAI = new GoogleGenerativeAI(ENV_VARS.GOOGLE_AI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-3.8-flash' });

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const extracted = await contentFromRequest(request);
    if (extracted.error) return extracted.error;
    const validatedData = requestSchema.safeParse({ content: extracted.content });

    if (!validatedData.success) {
      return NextResponse.json(
        { 
          status: API_RESPONSE.ERROR,
          error: 'Invalid request data',
          details: validatedData.error.issues.map(err => ({
            path: err.path.join('.'),
            message: err.message
          }))
        },
        { status: 400 }
      );
    }

    const { content } = validatedData.data;

    const prompt = `Parse this resume content and extract structured information. Format the response as a JSON object with these exact sections:

    {
      "summary": "professional summary or objective",
      "education": [
        {
          "institution": "school name",
          "degree": "degree name",
          "field": "field of study",
          "dates": "start date - end date",
          "gpa": "GPA if available"
        }
      ],
      "experience": [
        {
          "company": "company name",
          "position": "job title",
          "dates": "start date - end date",
          "responsibilities": ["responsibility 1", "responsibility 2"]
        }
      ],
      "skills": {
        "technical": ["skill 1", "skill 2"],
        "soft": ["skill 1", "skill 2"]
      },
      "projects": [
        {
          "name": "project name",
          "description": "project description",
          "technologies": ["tech 1", "tech 2"]
        }
      ]
    }

    Resume Content:
    ${content}

    Only respond with the JSON object, no other text.`;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const parsed: ParsedResume = parsedResumeSchema.parse(extractJson(response.text()));

    return NextResponse.json({
      status: API_RESPONSE.SUCCESS,
      data: parsed
    });
  } catch (error) {
    console.error('Error parsing resume:', error);
    const malformed = error instanceof SyntaxError || error instanceof z.ZodError;
    return NextResponse.json(
      { 
        status: API_RESPONSE.ERROR,
        error: malformed ? 'Resume parser returned an unexpected format' : 'Failed to parse resume'
      },
      { status: 500 }
    );
  }
}
