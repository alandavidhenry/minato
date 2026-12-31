// src/app/api/admin/manual/route.ts
import { NextResponse } from 'next/server'

import { requireOwner } from '@/lib/access'
import { generateUserManualPDF } from '@/lib/pdf/user-manual-pdf'

export async function GET() {
  const access = await requireOwner()
  if (access.response) return access.response

  try {
    const buffer = await generateUserManualPDF()
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="minato-user-guide.pdf"'
      }
    })
  } catch (error) {
    console.error('Error generating user manual PDF:', error)
    return NextResponse.json(
      { error: 'Failed to generate PDF' },
      { status: 500 }
    )
  }
}
