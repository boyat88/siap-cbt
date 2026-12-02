import type { CbtExam, CbtQuestion } from '../types'
import { downloadJson } from './backup'

export const CBT_BACKUP_APP = 'SIAP SMP CBT'
export const CBT_BACKUP_VERSION = 1

export interface CbtBackupPayload {
  app: string
  version: number
  createdAt: string
  exams: CbtExam[]
}

export interface ParsedCbtBackup {
  exams: CbtExam[]
  createdAt?: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function normalizeQuestion(value: unknown, examTitle: string, index: number): CbtQuestion {
  if (!isRecord(value)) {
    throw new Error(`Soal ke-${index + 1} pada ujian "${examTitle}" tidak valid.`)
  }
  const type = value.type === 'pg' || value.type === 'essay' ? value.type : null
  if (!type) {
    throw new Error(`Soal ke-${index + 1} pada ujian "${examTitle}" memiliki jenis yang tidak dikenali.`)
  }
  if (typeof value.id !== 'string' || !value.id) {
    throw new Error(`Soal ke-${index + 1} pada ujian "${examTitle}" tidak memiliki ID.`)
  }
  if (typeof value.text !== 'string') {
    throw new Error(`Teks soal ke-${index + 1} pada ujian "${examTitle}" tidak valid.`)
  }
  if (!Array.isArray(value.options)) {
    throw new Error(`Opsi soal ke-${index + 1} pada ujian "${examTitle}" tidak ditemukan.`)
  }

  return {
    id: value.id,
    type,
    text: value.text,
    sectionStimulus: asString(value.sectionStimulus),
    stimulus: asString(value.stimulus),
    options: value.options.filter((option): option is string => typeof option === 'string'),
    answer: typeof value.answer === 'string' ? value.answer : undefined,
    points: asNumber(value.points, 0),
  }
}

function normalizeExam(value: unknown, index: number): CbtExam {
  if (!isRecord(value)) {
    throw new Error(`Ujian ke-${index + 1} di file cadangan tidak valid.`)
  }
  if (typeof value.id !== 'string' || !value.id) {
    throw new Error(`Ujian ke-${index + 1} di file cadangan tidak memiliki ID.`)
  }
  if (!Array.isArray(value.questions)) {
    throw new Error(`Daftar soal ujian "${asString(value.title, value.id)}" tidak ditemukan.`)
  }

  const now = new Date().toISOString()
  const title = asString(value.title, `Ujian ${index + 1}`)
  const status = value.status === 'aktif' || value.status === 'selesai' ? value.status : 'draft'

  return {
    id: value.id,
    title,
    subject: asString(value.subject),
    classIds: Array.isArray(value.classIds)
      ? value.classIds.filter((classId): classId is string => typeof classId === 'string')
      : [],
    teacherId: asString(value.teacherId),
    teacherName: asString(value.teacherName),
    durationMinutes: asNumber(value.durationMinutes, 60),
    token: asString(value.token),
    status,
    shuffleQuestions: value.shuffleQuestions !== false,
    shuffleOptions: value.shuffleOptions !== false,
    maxViolations: asNumber(value.maxViolations, 3),
    showResult: Boolean(value.showResult),
    questions: value.questions.map((question, questionIndex) =>
      normalizeQuestion(question, title, questionIndex),
    ),
    createdAt: asString(value.createdAt, now),
    updatedAt: asString(value.updatedAt, now),
  }
}

export function createCbtBackup(exams: CbtExam[]): CbtBackupPayload {
  return {
    app: CBT_BACKUP_APP,
    version: CBT_BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    exams,
  }
}

export function cbtBackupFileName(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return [
    'backup-soal-cbt',
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    `${pad(date.getHours())}${pad(date.getMinutes())}`,
  ]
    .join('-')
    .concat('.json')
}

export function downloadCbtBackup(exams: CbtExam[]): void {
  downloadJson(createCbtBackup(exams), cbtBackupFileName())
}

/** Menerima format baru (dengan pembungkus) maupun array ujian mentah. */
export function parseCbtBackup(text: string): ParsedCbtBackup {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('File yang dipilih bukan JSON yang valid.')
  }

  const rawExams = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.exams)
      ? parsed.exams
      : null

  if (!rawExams) {
    throw new Error('File cadangan tidak berisi daftar ujian CBT.')
  }
  if (rawExams.length === 0) {
    throw new Error('File cadangan tidak berisi ujian sama sekali.')
  }

  const exams = rawExams.map((exam, index) => normalizeExam(exam, index))
  const createdAt = !Array.isArray(parsed) && isRecord(parsed) && typeof parsed.createdAt === 'string'
    ? parsed.createdAt
    : undefined

  return { exams, createdAt }
}
