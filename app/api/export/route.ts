import { NextResponse } from 'next/server'

/** Placeholder for future Remotion Lambda / server-side export. */
export async function POST() {
  return NextResponse.json(
    {
      error: 'Cloud render is not available yet. Use browser export in the editor.',
      code: 'cloud_export_unavailable',
    },
    { status: 501 },
  )
}
