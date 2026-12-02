import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Download, FileText, ShieldCheck, Upload } from 'lucide-react'
import { Badge, Button, Card, CardHeader, Modal, PageHeader, useToast } from '../components/ui'
import { downloadCbtBackup, parseCbtBackup, type ParsedCbtBackup } from '../lib/cbtBackup'
import { relativeTime } from '../lib/utils'
import { useCbt } from '../store/CbtContext'
import type { CbtExam } from '../types'

export function CbtCadangan() {
  const cbt = useCbt()
  const toast = useToast()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<ParsedCbtBackup | null>(null)
  const [reading, setReading] = useState(false)

  const totalQuestions = cbt.exams.reduce((total, exam) => total + exam.questions.length, 0)
  const questionCount = (exams: CbtExam[]) => exams.reduce((total, exam) => total + exam.questions.length, 0)

  const handleDownload = () => {
    if (cbt.exams.length === 0) {
      toast('Belum ada ujian untuk dicadangkan.', 'error')
      return
    }
    downloadCbtBackup(cbt.exams)
    toast(`${cbt.exams.length} ujian dan ${totalQuestions} soal berhasil diunduh.`, 'success')
  }

  const handleFile = async (file: File) => {
    setReading(true)
    try {
      const text = await file.text()
      const parsed = parseCbtBackup(text)
      setPending(parsed)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Gagal membaca file cadangan.', 'error')
    } finally {
      setReading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleRestore = () => {
    if (!pending) return
    const restored = cbt.restoreExams(pending.exams)
    toast(
      restored > 0
        ? `${restored} ujian berhasil dipulihkan dan disinkronkan ke server.`
        : 'Semua ujian dari cadangan sudah tersedia; tidak ada yang perlu diperbarui.',
      'success',
    )
    setPending(null)
    void cbt.refreshNow()
  }

  return (
    <div>
      <PageHeader
        eyebrow="Computer-Based Test"
        title="Cadangan Soal CBT"
        description="Simpan seluruh bank soal ujian ke file JSON atau pulihkan dari file cadangan. Data tetap disinkronkan ke server seperti biasa."
        actions={
          <Button variant="outline" size="md" onClick={() => navigate('/cbt')}>
            <ArrowLeft size={15} />
            Kembali ke Ujian
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Badge tone="navy">{cbt.exams.length} ujian</Badge>
        <Badge tone="slate">{totalQuestions} soal</Badge>
        <Badge tone={cbt.syncStatus === 'error' ? 'rose' : 'emerald'}>
          {cbt.syncStatus === 'error'
            ? 'Sinkronisasi bermasalah'
            : cbt.syncStatus === 'syncing'
              ? 'Menyinkronkan...'
              : 'Sinkronisasi aktif'}
        </Badge>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Unduh Cadangan Soal"
            description="Ekspor semua ujian beserta soal PG, esai, token, kelas, dan pengaturannya."
          />
          <div className="space-y-3 px-5 py-5">
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-brand-500 shadow-sm">
                <Download size={18} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-700">File JSON (.json)</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                Berisi {cbt.exams.length} ujian dan {totalQuestions} soal. Tidak termasuk jawaban atau nilai siswa.
              </p>
              <Button variant="outline" size="sm" className="mt-3 w-full" onClick={handleDownload}>
                <Download size={13} /> Unduh Cadangan Soal
              </Button>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              Simpan file ini di tempat aman. Gunakan menu Pulihkan jika ujian hilang atau perlu dipindah ke perangkat lain.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Pulihkan dari Cadangan"
            description="Impor ujian dari file hasil Unduh Cadangan Soal."
          />
          <div className="space-y-3 px-5 py-5">
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-4 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-500 shadow-sm">
                <Upload size={18} />
              </div>
              <p className="mt-2 text-[11px] font-semibold text-slate-700">Pilih File Cadangan</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                Ujian dengan ID yang sama akan diperbarui hanya jika cadangan lebih baru. Ujian lain ditambahkan.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 w-full"
                loading={reading}
                disabled={reading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={13} /> {reading ? 'Membaca file...' : 'Pilih File Cadangan'}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void handleFile(file)
                }}
              />
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400">
              File cadangan dari aplikasi ini maupun array ujian lama tetap diterima.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHeader
          title="Ujian Tersimpan"
          description="Daftar ujian yang saat ini ada di perangkat dan server."
        />
        <div className="px-5 py-5">
          {cbt.exams.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada ujian CBT tersimpan.</p>
          ) : (
            <div className="space-y-2">
              {cbt.exams.map((exam) => (
                <div
                  key={exam.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <FileText size={15} className="shrink-0 text-slate-400" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-navy-950">{exam.title}</p>
                      <p className="text-[10px] text-slate-500">
                        {exam.subject || 'Mapel belum diisi'} · {exam.questions.length} soal · diperbarui{' '}
                        {relativeTime(exam.updatedAt)}
                      </p>
                    </div>
                  </div>
                  <Badge tone={exam.status === 'aktif' ? 'emerald' : exam.status === 'selesai' ? 'sky' : 'slate'}>
                    {exam.status === 'aktif' ? 'Aktif' : exam.status === 'selesai' ? 'Selesai' : 'Draft'}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-[11px] text-emerald-800">
        <ShieldCheck size={15} className="mt-0.5 shrink-0" />
        <p>
          Cadangan soal berbeda dengan cadangan data utama di menu Pengaturan. Simpan keduanya secara berkala agar
          data sekolah dan bank soal tetap aman.
        </p>
      </div>

      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Pulihkan ujian dari cadangan?"
        description="Periksa isi file sebelum dipulihkan."
        size="sm"
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setPending(null)}>
              Batal
            </Button>
            <Button size="md" onClick={handleRestore}>
              <Upload size={15} />
              Pulihkan
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            File berisi <strong>{pending?.exams.length ?? 0} ujian</strong> dan{' '}
            <strong>{pending ? questionCount(pending.exams) : 0} soal</strong>.
          </p>
          <div className="max-h-52 space-y-1.5 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/60 p-3">
            {pending?.exams.map((exam) => (
              <div key={exam.id} className="flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium text-navy-950">{exam.title}</span>
                <span className="shrink-0 text-slate-500">{exam.questions.length} soal</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500">
            Proses ini menambahkan ujian baru atau memperbarui ujian lama. Ujian yang ada di aplikasi tidak dihapus.
          </p>
        </div>
      </Modal>
    </div>
  )
}
