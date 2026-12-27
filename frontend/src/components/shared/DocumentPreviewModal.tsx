import React, { useEffect } from 'react';
import { Download, FileText } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface DocumentPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  fileName?: string;
  url: string | null;
  isObjectUrl: boolean;
  mimeType: string;
  isLoading: boolean;
  error: string | null;
}

export const DocumentPreviewModal: React.FC<DocumentPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  fileName,
  url,
  isObjectUrl,
  mimeType,
  isLoading,
  error,
}) => {
  useEffect(() => {
    return () => {
      if (isObjectUrl && url) {
        window.URL.revokeObjectURL(url);
      }
    };
  }, [isObjectUrl, url]);

  const isImage = mimeType.startsWith('image/');
  const isPdf = mimeType === 'application/pdf' || (fileName || '').toLowerCase().endsWith('.pdf');

  const handleDownload = () => {
    if (!url) return;
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fileName || 'document');
    if (!isObjectUrl) {
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
    }
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="xl">
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-16 text-center text-xs text-slate-500 dark:text-slate-400">
            Loading document preview...
          </div>
        ) : error ? (
          <div className="p-6 text-center rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        ) : url ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden flex items-center justify-center min-h-[380px] max-h-[65vh]">
            {isImage ? (
              <img
                src={url}
                alt={fileName || title}
                className="max-w-full max-h-[65vh] object-contain"
              />
            ) : isPdf ? (
              <iframe
                src={url}
                title={fileName || title}
                className="w-full h-[65vh] border-0 bg-white"
              />
            ) : (
              <div className="p-10 text-center space-y-2 text-xs text-slate-500 dark:text-slate-400">
                <FileText className="w-10 h-10 mx-auto text-slate-400" />
                <p>Preview is not supported for this file format.</p>
                <p className="font-mono text-[11px]">{fileName}</p>
              </div>
            )}
          </div>
        ) : null}

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[60%]">
            {fileName || ''}
          </span>
          <div className="flex items-center gap-2">
            {url && (
              <Button variant="primary" size="sm" onClick={handleDownload}>
                <Download className="w-3.5 h-3.5 mr-1.5" /> Download
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
