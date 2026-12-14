import { Button } from './Button';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { formatDateKey, localDateKey } from '../lib/date';

export function CertificateSheet({
  studentName,
  className,
}: {
  studentName: string;
  className: string;
}) {
  return (
    <div className="certificate-sheet">
      <div className="certificate-sheet__inner">
        <div className="certificate-sheet__top">
          <span className="certificate-sheet__brand">READ · THINK · CREATE</span>
          <span className="certificate-sheet__year">2026</span>
        </div>
        <p className="certificate-sheet__eyebrow">«Ұлан» газетімен бірлескен жоба</p>
        <h2>КУӘЛІК</h2>
        <p className="certificate-sheet__lead">«Жас тілшісі» атағы</p>
        <span className="certificate-sheet__ornament" aria-hidden="true">
          ✦
        </span>
        <p className="certificate-sheet__name">{studentName}</p>
        <p className="certificate-sheet__text">
          {className} оқушысына оқыған кітаптары туралы «Ұлан» газетіне үзбей мақала
          жазып, шығармашылық белсенділік пен оқырмандық мәдениет танытқаны үшін
          беріледі.
        </p>
        <div className="certificate-sheet__bottom">
          <div>
            <span>Күні</span>
            <strong>{formatDateKey(localDateKey(), true)}</strong>
          </div>
          <div className="certificate-sheet__seal">
            <span>✦</span>
            <small>READ CREATE</small>
          </div>
          <div>
            <span>Сынып жетекшісі</span>
            <strong>________________</strong>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CertificateModal({
  open,
  onClose,
  studentName,
  className,
}: {
  open: boolean;
  onClose: () => void;
  studentName: string;
  className: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="«Жас тілшісі» куәлігі"
      size="lg"
      footer={
        <div className="modal-actions">
          <Button variant="ghost" onClick={onClose}>
            Жабу
          </Button>
          <Button onClick={() => window.print()} leftIcon={<Icon name="download" size={18} />}>
            Басып шығару / PDF
          </Button>
        </div>
      }
    >
      <CertificateSheet studentName={studentName} className={className} />
      <p className="certificate-hint">
        PDF етіп сақтау үшін басып шығару терезесінде «PDF ретінде сақтау» қадамын
        таңдаңыз.
      </p>
    </Modal>
  );
}
