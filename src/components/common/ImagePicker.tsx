import { useRef } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { validateImage } from '@/lib/upload';
import { useL } from '@/hooks/useL';

export interface PickedImage { key: string; url: string; file?: File; existingId?: string; path?: string; color?: string }

export function ImagePicker({ images, onChange, max = 8, single = false, colors }: { images: PickedImage[]; onChange: (v: PickedImage[]) => void; max?: number; single?: boolean; colors?: string[] }) {
  const { l } = useL();
  const input = useRef<HTMLInputElement>(null);
  const error = useRef('');
  const add = (files: FileList | null) => {
    if (!files) return;
    error.current = '';
    const next = single ? [] : [...images];
    for (const f of Array.from(files)) {
      const bad = validateImage(f);
      if (bad) { error.current = bad === 'type' ? l('نوع الصورة غير مدعوم (JPEG/PNG/WebP)', 'Type non supporté (JPEG/PNG/WebP)', 'Unsupported type (JPEG/PNG/WebP)') : l('الصورة أكبر من 5 ميغابايت', 'Image > 5 Mo', 'Image > 5 MB'); continue; }
      if (next.length < max) next.push({ key: crypto.randomUUID(), url: URL.createObjectURL(f), file: f });
    }
    onChange(next);
    if (input.current) input.current.value = '';
  };
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {images.map((im, idx) => (
          <div key={im.key} className="w-24 animate-scale-in space-y-1">
            <div className="relative h-24 w-24 overflow-hidden rounded-xl bg-gray-100">
              <img src={im.url} alt="" className="h-full w-full object-cover" />
              <button type="button" aria-label={l('حذف', 'Supprimer')} onClick={() => onChange(images.filter((x) => x.key !== im.key))} className="absolute end-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white"><X size={14} /></button>
              {!single && <span className="absolute start-1 bottom-1 rounded bg-black/60 px-1.5 text-[10px] text-white">{idx + 1}</span>}
            </div>
            {colors && colors.length > 0 && (
              <select className="input !px-1 !py-1 text-xs" aria-label={l('لون الصورة', 'Couleur de la photo', 'Photo color')} value={im.color ?? ''} onChange={(e) => onChange(images.map((x) => (x.key === im.key ? { ...x, color: e.target.value || undefined } : x)))}>
                <option value="">{l('كل الألوان', 'Toutes couleurs', 'All colors')}</option>
                {colors.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </div>
        ))}
        {(single ? images.length === 0 : images.length < max) && (
          <button type="button" onClick={() => input.current?.click()} className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-brand/40 text-brand transition hover:bg-brand-light">
            <ImagePlus aria-hidden /><span className="sr-only">{l('إضافة صورة', 'Ajouter une image')}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={!single} className="hidden" onChange={(e) => add(e.target.files)} />
      {error.current && <p role="alert" className="mt-1 text-sm text-red-600">{error.current}</p>}
    </div>
  );
}
