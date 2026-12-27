import React, { useMemo, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
  Download,
  History,
  ArrowRight,
  ArrowLeft,
  Layers,
  SlidersHorizontal,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { excelUploadService } from '../../services/excelUpload.service';
import type {
  ColumnMappingEntry,
  SheetInspection,
  UniversalImportResult,
  UniversalImportType,
  UniversalInspectResponse,
  UniversalPreviewResponse,
} from '../../services/excelUpload.service';
import { academicService } from '../../services/academic.service';
import { examinationsService } from '../../services/examinations.service';
import { FileUpload } from '../../components/ui/FileUpload';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../utils/formatters';

type WizardStep = 'upload' | 'map' | 'preview' | 'done';

export const StudentUpload: React.FC = () => {
  const [step, setStep] = useState<WizardStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<UniversalInspectResponse | null>(null);
  const [selectedSheetName, setSelectedSheetName] = useState('');
  const [sheetInfo, setSheetInfo] = useState<SheetInspection | null>(null);
  const [importType, setImportType] = useState<UniversalImportType>('STUDENT_MASTER');
  const [headerRowIndex, setHeaderRowIndex] = useState<number>(0);
  const [mappingMap, setMappingMap] = useState<Record<number, string>>({});
  const [preview, setPreview] = useState<UniversalPreviewResponse | null>(null);
  const [result, setResult] = useState<UniversalImportResult | null>(null);

  // Context selectors from PostgreSQL
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedExamId, setSelectedExamId] = useState('');

  const { data: batches = [] } = useQuery({
    queryKey: ['uploadAcademicBatches'],
    queryFn: () => academicService.getBatches(),
  });

  const { data: sections = [] } = useQuery({
    queryKey: ['uploadSections', selectedBatchId],
    queryFn: () => academicService.getSections(selectedBatchId || undefined),
  });

  const { data: exams = [] } = useQuery({
    queryKey: ['uploadExaminations'],
    queryFn: () => examinationsService.getExaminations(),
  });

  const {
    data: uploadHistory = [],
    isLoading: isHistoryLoading,
    refetch: refetchHistory,
  } = useQuery({
    queryKey: ['excelUploadHistory'],
    queryFn: () => excelUploadService.getUploadHistory(),
  });

  const activeSchema = useMemo(
    () => inspection?.schemas.find((s) => s.type === importType) || null,
    [inspection, importType]
  );

  const applySheetInspection = (info: SheetInspection) => {
    setSheetInfo(info);
    setSelectedSheetName(info.sheetName);
    setImportType(info.detectedType);
    setHeaderRowIndex(info.headerRowIndex);

    const nextMap: Record<number, string> = {};
    for (const col of info.columns) {
      if (col.suggestedField) nextMap[col.index] = col.suggestedField;
      else if (info.detectedType === 'STUDENT_MASTER') nextMap[col.index] = '__EXTRA__';
      else nextMap[col.index] = '__IGNORE__';
    }
    setMappingMap(nextMap);
  };

  const inspectMutation = useMutation({
    mutationFn: (f: File) => excelUploadService.inspectUniversalWorkbook(f),
    onSuccess: (data) => {
      setInspection(data);
      setPreview(null);
      setResult(null);
      const rec =
        data.sheets.find((s) => s.sheetName === data.recommendedSheet) || data.sheets[0];
      if (rec) applySheetInspection(rec);
      setStep('map');
      toast.success(`Analyzed ${data.sheets.length} worksheet(s). Review column mapping below.`);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Could not inspect uploaded file.');
    },
  });

  const reinspectMutation = useMutation({
    mutationFn: (payload: { sheetName: string; headerRowIndex?: number; importType?: UniversalImportType }) =>
      excelUploadService.inspectUniversalSheet({
        token: inspection!.token,
        sheetName: payload.sheetName,
        headerRowIndex: payload.headerRowIndex,
        importType: payload.importType,
      }),
    onSuccess: (info) => {
      applySheetInspection(info);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Failed to update sheet inspection.');
    },
  });

  const buildMappingPayload = (): ColumnMappingEntry[] => {
    if (!sheetInfo) return [];
    return sheetInfo.columns.map((col) => ({
      columnIndex: col.index,
      header: col.header,
      targetField: mappingMap[col.index] || '__IGNORE__',
    }));
  };

  const previewMutation = useMutation({
    mutationFn: () =>
      excelUploadService.previewUniversalImport({
        token: inspection!.token,
        sheetName: selectedSheetName,
        headerRowIndex,
        importType,
        mapping: buildMappingPayload(),
      }),
    onSuccess: (data) => {
      setPreview(data);
      setStep('preview');
      if (data.missingRequiredFields.length > 0) {
        toast.error(`Missing required field(s): ${data.missingRequiredFields.join(', ')}`);
      } else {
        toast.success(`Validated ${data.summary.totalRows} row(s). Ready to review and import.`);
      }
    },
    onError: (err: any) => {
      toast.error(err.message || 'Validation preview failed.');
    },
  });

  const importMutation = useMutation({
    mutationFn: () =>
      excelUploadService.confirmUniversalImport({
        token: inspection!.token,
        sheetName: selectedSheetName,
        headerRowIndex,
        importType,
        mapping: buildMappingPayload(),
        batchId: selectedBatchId ? Number(selectedBatchId) : undefined,
        sectionId: selectedSectionId ? Number(selectedSectionId) : undefined,
        examinationId: selectedExamId ? Number(selectedExamId) : undefined,
      }),
    onSuccess: (res) => {
      setResult(res);
      setStep('done');
      setFile(null);
      setInspection(null);
      setPreview(null);
      refetchHistory();
      toast.success(`Import complete: ${res.inserted} inserted, ${res.updated} updated.`);
    },
    onError: (err: any) => {
      toast.error(err.message || 'Import transaction failed and was rolled back.');
    },
  });

  const resetWizard = () => {
    setStep('upload');
    setFile(null);
    setInspection(null);
    setSheetInfo(null);
    setPreview(null);
    setResult(null);
    setMappingMap({});
  };

  const mappedKeys = new Set(Object.values(mappingMap).filter((v) => !v.startsWith('__')));
  const missingRequired =
    activeSchema?.fields.filter((f) => f.required && !mappedKeys.has(f.key)) || [];

  const handleDownloadErrors = async (uploadId: string, fileName: string) => {
    try {
      await excelUploadService.downloadErrorReport(uploadId, fileName);
      toast.success('Error report downloaded.');
    } catch (err: any) {
      toast.error(err.message || 'Failed to download error report.');
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            Universal Excel &amp; CSV Import Center
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Upload any academic workbook (.xlsx, .xls, or .csv). Automatically detects sheets, maps columns, merges safely, and logs audit history.
          </p>
        </div>
        {step !== 'upload' && (
          <Button variant="outline" size="sm" onClick={resetWizard}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" /> Start New Upload
          </Button>
        )}
      </div>

      {/* Step Indicator */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { id: 'upload', label: '1. Upload File', icon: <Upload className="w-4 h-4" /> },
          { id: 'map', label: '2. Map Columns', icon: <SlidersHorizontal className="w-4 h-4" /> },
          { id: 'preview', label: '3. Validate & Preview', icon: <ShieldCheck className="w-4 h-4" /> },
          { id: 'done', label: '4. Import Complete', icon: <CheckCircle2 className="w-4 h-4" /> },
        ].map((s) => {
          const isCurrent = step === s.id;
          return (
            <div
              key={s.id}
              className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold ${
                isCurrent
                  ? 'bg-primary-50 dark:bg-primary-950/40 border-primary-300 dark:border-primary-700 text-primary-700 dark:text-primary-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {s.icon}
              <span>{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* STEP 1: Upload */}
      {step === 'upload' && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-5">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Select Any Academic Spreadsheet
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Supports Student Master, Tabular Marks, Attendance, Subjects, Faculty, and Academic Enrollment sheets (.xlsx, .xls, .csv up to 25 MB).
              Unrecognized columns can be kept automatically as Additional Student Info.
            </p>
          </div>

          <FileUpload
            accept=".xlsx,.xls,.csv"
            maxSizeMB={25}
            onFileSelect={(f) => setFile(f)}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {file ? `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)` : 'No file selected yet.'}
            </span>
            <Button
              variant="primary"
              disabled={!file}
              isLoading={inspectMutation.isPending}
              onClick={() => file && inspectMutation.mutate(file)}
            >
              Inspect Workbook <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 2: Sheet Selection & Manual Column Mapping */}
      {step === 'map' && inspection && sheetInfo && (
        <div className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">
                Worksheet ({inspection.sheets.length})
              </label>
              <Select
                options={inspection.sheets.map((s) => ({
                  label: `${s.sheetName} (${s.nonEmptyRows} rows)`,
                  value: s.sheetName,
                }))}
                value={selectedSheetName}
                onChange={(e) => {
                  reinspectMutation.mutate({ sheetName: e.target.value });
                }}
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">
                Data Type (Confidence: {sheetInfo.confidence})
              </label>
              <Select
                options={inspection.schemas.map((sc) => ({ label: sc.label, value: sc.type }))}
                value={importType}
                onChange={(e) => {
                  const nextType = e.target.value as UniversalImportType;
                  reinspectMutation.mutate({
                    sheetName: selectedSheetName,
                    headerRowIndex,
                    importType: nextType,
                  });
                }}
              />
            </div>

            <div>
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">
                Header Row Number
              </label>
              <input
                type="number"
                min={1}
                max={Math.max(1, sheetInfo.totalRows)}
                value={headerRowIndex + 1}
                onChange={(e) => {
                  const rowNum = Math.max(1, Number(e.target.value) || 1);
                  setHeaderRowIndex(rowNum - 1);
                }}
                onBlur={() =>
                  reinspectMutation.mutate({
                    sheetName: selectedSheetName,
                    headerRowIndex,
                    importType,
                  })
                }
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {sheetInfo.isWideExamFormat && importType === 'EXAMINATION_RESULT' && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This sheet appears to be a <strong>wide-format marks matrix</strong> (repeated Int/Ext/Tot/Gr columns per subject).
                For wide-format matrices, use the dedicated <strong>Marks Upload</strong> page for automatic multi-subject parsing.
              </span>
            </div>
          )}

          {missingRequired.length > 0 && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Required field(s) not mapped yet: <strong>{missingRequired.map((f) => f.label).join(', ')}</strong>
            </div>
          )}

          {/* Column Mapping Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">Excel Column</th>
                  <th className="px-4 py-3">Sample Values</th>
                  <th className="px-4 py-3">Non-Empty</th>
                  <th className="px-4 py-3">Map To Database Field</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sheetInfo.columns.map((col) => {
                  const selectedTarget = mappingMap[col.index] || '__IGNORE__';
                  return (
                    <tr key={col.index} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                        {col.header}
                        <span className="ml-2 text-[10px] font-normal text-slate-400">({col.inferredType})</span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 dark:text-slate-400 max-w-xs truncate">
                        {col.sampleValues.length > 0 ? col.sampleValues.join(' · ') : '—'}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                        {col.nonEmptyCount}/{sheetInfo.nonEmptyRows}
                      </td>
                      <td className="px-4 py-3 min-w-[240px]">
                        <select
                          value={selectedTarget}
                          onChange={(e) =>
                            setMappingMap((prev) => ({ ...prev, [col.index]: e.target.value }))
                          }
                          className="w-full px-3 py-1.5 text-xs rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-primary-500"
                        >
                          <option value="__IGNORE__">— Ignore Column —</option>
                          {activeSchema?.supportsExtraData && (
                            <option value="__EXTRA__">★ Keep as Additional Info (extra_data)</option>
                          )}
                          {activeSchema?.fields.map((f) => (
                            <option key={f.key} value={f.key}>
                              {f.label}{f.required ? ' *' : ''}{f.sensitive ? ' (Masked)' : ''}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Button variant="outline" size="sm" onClick={resetWizard}>
              <ArrowLeft className="w-4 h-4 mr-1.5" /> Change File
            </Button>
            <Button
              variant="primary"
              isLoading={previewMutation.isPending}
              disabled={missingRequired.length > 0}
              onClick={() => previewMutation.mutate()}
            >
              Validate &amp; Preview Rows <ArrowRight className="w-4 h-4 ml-1.5" />
            </Button>
          </div>
        </div>
      )}

      {/* STEP 3: Preview, Context & Confirm */}
      {step === 'preview' && preview && (
        <div className="space-y-5">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { label: 'Total Rows', value: preview.summary.totalRows, tone: 'text-slate-900 dark:text-white' },
              { label: 'To Insert (New)', value: preview.summary.toInsert, tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'To Merge (Update)', value: preview.summary.toUpdate, tone: 'text-primary-600 dark:text-primary-400' },
              { label: 'Duplicates in File', value: preview.summary.duplicateRows, tone: 'text-amber-600 dark:text-amber-400' },
              { label: 'Invalid / Rejected', value: preview.summary.invalidRows, tone: 'text-rose-600 dark:text-rose-400' },
            ].map((k) => (
              <div
                key={k.label}
                className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {k.label}
                </p>
                <p className={`text-2xl font-bold mt-1 tabular-nums ${k.tone}`}>{k.value}</p>
              </div>
            ))}
          </div>

          {/* Academic Context Selectors */}
          {(activeSchema?.requiresBatchContext || activeSchema?.requiresExamContext) && (
            <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-3">
              <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-primary-500" /> Optional Academic Context (PostgreSQL)
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {activeSchema.requiresBatchContext && (
                  <>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Academic Batch</label>
                      <Select
                        options={[
                          { label: 'No batch assignment', value: '' },
                          ...batches.map((b) => ({ label: b.batchName, value: b.id })),
                        ]}
                        value={selectedBatchId}
                        onChange={(e) => {
                          setSelectedBatchId(e.target.value);
                          setSelectedSectionId('');
                        }}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Section</label>
                      <Select
                        options={[
                          { label: 'No section override', value: '' },
                          ...sections.map((s) => ({ label: `Section ${s.sectionName}`, value: s.id })),
                        ]}
                        value={selectedSectionId}
                        onChange={(e) => setSelectedSectionId(e.target.value)}
                      />
                    </div>
                  </>
                )}
                {activeSchema.requiresExamContext && (
                  <div>
                    <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase block mb-1">Target Examination *</label>
                    <Select
                      options={[
                        { label: 'Select Examination...', value: '' },
                        ...exams.map((ex: any) => ({ label: ex.examName, value: ex.id })),
                      ]}
                      value={selectedExamId}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                    />
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Safe merge guarantee: existing non-empty student values in PostgreSQL are never overwritten by blank cells.
              </p>
            </div>
          )}

          {/* Validation Errors Preview */}
          {preview.validationErrors.length > 0 && (
            <div className="p-5 bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800/50 rounded-2xl space-y-2">
              <h4 className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                {preview.validationErrors.length} Row(s) Will Be Skipped (Errors / Duplicates)
              </h4>
              <div className="max-h-40 overflow-y-auto space-y-1 text-xs text-rose-700 dark:text-rose-300">
                {preview.validationErrors.slice(0, 20).map((err, i) => (
                  <p key={i}>
                    <span className="font-mono font-bold">Row {err.rowNumber}</span> ({err.identifier}): {err.reason}
                  </p>
                ))}
              </div>
            </div>
          )}

          {/* Row Preview Table */}
          <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-3">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
              Sample Preview (First {preview.previewRows.length} rows)
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                  <tr>
                    <th className="px-3 py-2.5">Row</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Parsed Values</th>
                    <th className="px-3 py-2.5">Extra Info</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {preview.previewRows.map((row) => (
                    <tr key={row.rowNumber}>
                      <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                      <td className="px-3 py-2">
                        <Badge
                          variant={
                            row.status === 'NEW'
                              ? 'success'
                              : row.status === 'UPDATE'
                                ? 'info'
                                : row.status === 'DUPLICATE'
                                  ? 'warning'
                                  : 'danger'
                          }
                        >
                          {row.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2 text-slate-700 dark:text-slate-300 max-w-md truncate">
                        {Object.entries(row.values)
                          .filter(([, v]) => v !== null && v !== '')
                          .slice(0, 5)
                          .map(([k, v]) => `${k}: ${v}`)
                          .join(' · ') || '—'}
                      </td>
                      <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                        {Object.keys(row.extra).length > 0 ? `${Object.keys(row.extra).length} field(s)` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <Button variant="outline" size="sm" onClick={() => setStep('map')}>
                <ArrowLeft className="w-4 h-4 mr-1.5" /> Adjust Mapping
              </Button>
              <Button
                variant="primary"
                isLoading={importMutation.isPending}
                disabled={
                  preview.summary.validRows === 0 ||
                  (Boolean(activeSchema?.requiresExamContext) && !selectedExamId)
                }
                onClick={() => importMutation.mutate()}
              >
                Confirm &amp; Import {preview.summary.validRows} Row(s)
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: Import Result Summary */}
      {step === 'done' && result && (
        <div className="p-6 bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl space-y-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-200">
                Import Completed Successfully
              </h3>
              <p className="text-xs text-emerald-700 dark:text-emerald-300">
                {result.fileName} • Sheet: {result.sheetName} • Type: {result.importType}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-slate-500 block">Total</span>
              <span className="text-lg font-bold tabular-nums">{result.totalRows}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-slate-500 block">Inserted</span>
              <span className="text-lg font-bold text-emerald-600 tabular-nums">{result.inserted}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-slate-500 block">Updated</span>
              <span className="text-lg font-bold text-primary-600 tabular-nums">{result.updated}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-slate-500 block">Duplicates</span>
              <span className="text-lg font-bold text-amber-600 tabular-nums">{result.duplicates}</span>
            </div>
            <div className="p-3 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-slate-500 block">Rejected</span>
              <span className="text-lg font-bold text-rose-600 tabular-nums">{result.failed}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {result.accountsProvisioned ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const creds = result.provisionedCredentials || [];
                  const esc = (v: unknown) => {
                    let s = String(v ?? '');
                    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
                    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
                  };
                  const csv = [
                    'Hall Ticket Number,Full Name,Username,Temporary Password',
                    ...creds.map((c) => [esc(c.hallTicketNumber), esc(c.fullName), esc(c.username), esc(c.temporaryPassword)].join(',')),
                  ].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                  const url = window.URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `acanexa_student_credentials_${result.uploadId}.csv`;
                  document.body.appendChild(a);
                  a.click();
                  a.remove();
                  window.URL.revokeObjectURL(url);
                }}
              >
                <Download className="w-4 h-4 mr-1.5" /> Download {result.accountsProvisioned} Login Credential(s)
              </Button>
            ) : null}
            {result.hasErrorReport && (
              <Button variant="outline" size="sm" onClick={() => handleDownloadErrors(result.uploadId, result.fileName)}>
                <Download className="w-4 h-4 mr-1.5" /> Download Error Report (CSV)
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={resetWizard}>
              Upload Another File
            </Button>
          </div>
          {result.accountProvisioningError && (
            <p className="text-xs text-amber-700 dark:text-amber-300 font-semibold">
              {result.accountProvisioningError}
            </p>
          )}
        </div>
      )}

      {/* Enriched Import History */}
      <div className="p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <History className="w-4 h-4 text-primary-500" /> Import Audit History
          </h3>
          <Button variant="ghost" size="sm" onClick={() => refetchHistory()}>
            <RefreshCw className="w-3.5 h-3.5 mr-1" /> Refresh
          </Button>
        </div>

        {isHistoryLoading ? (
          <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
        ) : uploadHistory.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
            No spreadsheet imports recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 uppercase text-[10px]">
                <tr>
                  <th className="px-4 py-3">File / Sheet</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Uploader</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Inserted / Updated</th>
                  <th className="px-4 py-3 text-right">Failed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Uploaded At</th>
                  <th className="px-4 py-3">Errors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {uploadHistory.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">{item.fileName}</p>
                      {item.sheetName && (
                        <p className="text-[10px] text-slate-500 dark:text-slate-400">Sheet: {item.sheetName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="info">{item.importType || (item.examinationId ? 'EXAMINATION_RESULT' : 'STUDENT_MASTER')}</Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{item.uploadedBy || 'admin'}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{item.totalRows}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{item.insertedRows || item.successfulRows}</span>
                      {' / '}
                      <span className="text-primary-600 dark:text-primary-400 font-semibold">{item.updatedRows || 0}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {item.failedRows}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={item.uploadStatus === 'COMPLETED' ? 'success' : item.uploadStatus === 'FAILED' ? 'danger' : 'warning'}>
                        {item.uploadStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTime(item.uploadedAt)}
                    </td>
                    <td className="px-4 py-3">
                      {item.hasErrorReport ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadErrors(item.id, item.fileName)}
                          className="text-[11px] py-1 px-2"
                        >
                          <Download className="w-3 h-3 mr-1" /> CSV
                        </Button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
