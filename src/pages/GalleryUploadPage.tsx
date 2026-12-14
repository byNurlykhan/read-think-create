import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { Icon } from '../components/Icon';
import { useToast } from '../components/Toast';
import { Card, PageHeader } from '../components/ui';
import { errorMessage } from '../lib/errors';
import { compressImage, formatBytes, type CompressedImage } from '../lib/image';
import { useAuth } from '../state/AuthContext';
import { useStudentData } from '../state/StudentDataContext';

export function GalleryUploadPage() {
  const { backend } = useAuth();
  const { refresh } = useStudentData();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [warningAccepted, setWarningAccepted] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [compressed, setCompressed] = useState<CompressedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [originalName, setOriginalName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    },
    [previewUrl],
  );

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setError(null);
    setCompressing(true);
    try {
      const result = await compressImage(file);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setCompressed(result);
      setPreviewUrl(URL.createObjectURL(result.blob));
      setOriginalName(file.name);
      setCaption('');
    } catch (caught) {
      setCompressed(null);
      setPreviewUrl(null);
      setError(errorMessage(caught));
    } finally {
      setCompressing(false);
    }
  };

  const canSubmit =
    warningAccepted && Boolean(compressed) && caption.trim().length >= 2 && !submitting;

  const handleSubmit = async () => {
    if (!compressed || !warningAccepted) return;
    setError(null);
    setSubmitting(true);
    try {
      await backend.submitMedia({ blob: compressed.blob, caption: caption.trim() });
      await refresh();
      showToast('Сурет мұғалім тексеруіне жіберілді. Бекітілген соң галереяға шығады.');
      navigate('/gallery');
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="narrow-page">
      <PageHeader
        backTo="/gallery"
        eyebrow="Сурет галереясы"
        title="Сурет жүктеу"
        subtitle="Оқыған кітабың бойынша салған суретті телефоннан түсіріп жүкте."
      />

      <Card className="upload-warning">
        <div className="upload-warning__head">
          <span className="upload-warning__icon">
            <Icon name="shield" size={28} />
          </span>
          <div>
            <h2>Жүктемес бұрын міндетті түрде тексер!</h2>
            <p>
              Суретте <strong>адамның беті, аты-жөні, мекенжайы</strong> немесе басқа
              жеке деректер көрінбеуі керек. Қағаз суреттің бұрышына атыңды жазба.
            </p>
          </div>
        </div>
        <label className="check-line">
          <input
            type="checkbox"
            checked={warningAccepted}
            onChange={(event) => setWarningAccepted(event.target.checked)}
          />
          <span>
            Мен суретте бет, аты-жөн және мекенжай жоқ екенін тексердім.
          </span>
        </label>
      </Card>

      <Card className="upload-card">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="file-input-hidden"
          onChange={(event) => void handleFile(event)}
          disabled={!warningAccepted}
        />
        {!compressed ? (
          <div className="upload-drop">
            <span className="upload-drop__icon">
              <Icon name="camera" size={38} />
            </span>
            <h2>Суретті таңда</h2>
            <p>
              Телефонда камерамен түсіруге немесе галереядан таңдауға болады.
              Сурет автоматты түрде 1200 px-ке дейін кішірейтіліп, метадеректері
              жойылады.
            </p>
            <Button
              onClick={() => fileInputRef.current?.click()}
              disabled={!warningAccepted || compressing}
              loading={compressing}
              leftIcon={<Icon name="upload" size={19} />}
            >
              {compressing ? 'Сурет өңделіп жатыр...' : 'Сурет таңдау'}
            </Button>
            {!warningAccepted ? (
              <small className="upload-drop__hint">
                Алдымен жоғарыдағы жеке деректер туралы ескертуді раста.
              </small>
            ) : null}
          </div>
        ) : (
          <div className="upload-preview">
            <div className="upload-preview__image">
              {previewUrl ? <img src={previewUrl} alt="Жүктелетін суреттің алдын ала көрінісі" /> : null}
            </div>
            <div className="upload-preview__info">
              <span className="chip chip--green">
                <Icon name="checkCircle" size={16} />
                Дайын
              </span>
              <h2>Сурет өңделді</h2>
              <p className="upload-preview__file">{originalName}</p>
              <ul className="upload-facts">
                <li>
                  <Icon name="image" size={18} />
                  {compressed.width} × {compressed.height} пиксель
                </li>
                <li>
                  <Icon name="download" size={18} />
                  {compressed.compressedBytes <= compressed.originalBytes
                    ? `${formatBytes(compressed.originalBytes)} → ${formatBytes(compressed.compressedBytes)}`
                    : `Қорытынды көлем: ${formatBytes(compressed.compressedBytes)}`}
                </li>
                <li>
                  <Icon name="shield" size={18} />
                  Метадеректер (EXIF) жойылды
                </li>
              </ul>
              <div className="field">
                <label className="field__label" htmlFor="gallery-caption">
                  Сурет атауы
                </label>
                <input
                  id="gallery-caption"
                  className="input"
                  value={caption}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Мысалы: Жұлдызды кітапханадағы түн"
                  maxLength={120}
                />
                <p className="field__hint">Қысқаша атау жаз — галереяда осылай көрінеді.</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={!warningAccepted}
                leftIcon={<Icon name="refresh" size={17} />}
              >
                Суретті ауыстыру
              </Button>
            </div>
          </div>
        )}

        {error ? (
          <div className="form-error" role="alert">
            <Icon name="alert" size={20} />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="upload-card__foot">
          <p className="form-footnote">
            <Icon name="info" size={17} />
            Мұғалім бекіткен соң сурет сынып галереясына шығады және +10 ұпай
            беріледі.
          </p>
          <Button
            onClick={() => void handleSubmit()}
            loading={submitting}
            disabled={!canSubmit}
            leftIcon={<Icon name="send" size={19} />}
          >
            Мұғалімге жіберу
          </Button>
        </div>
      </Card>
    </div>
  );
}
