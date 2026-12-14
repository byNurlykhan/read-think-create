import { useState } from 'react';
import { useInstallPrompt } from '../hooks/useInstallPrompt';
import { Button } from './Button';
import { Icon } from './Icon';
import { Modal } from './Modal';

export function InstallButton() {
  const { canPrompt, standalone, prompt } = useInstallPrompt();
  const [helpOpen, setHelpOpen] = useState(false);

  if (standalone) return null;

  const handleClick = async () => {
    if (canPrompt) {
      const accepted = await prompt();
      if (accepted) return;
    }
    setHelpOpen(true);
  };

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="install-btn"
        onClick={() => void handleClick()}
        leftIcon={<Icon name="download" size={18} />}
      >
        Орнату
      </Button>
      <Modal
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Қосымшаны орнату"
        size="sm"
        footer={
          <Button onClick={() => setHelpOpen(false)} fullWidth>
            Түсінікті
          </Button>
        }
      >
        <div className="install-help">
          <p>
            <strong>Android (Chrome):</strong> мәзірдегі <span>⋮</span> белгісін басып, «Қосымшаны орнату» немесе «Басты экранға қосу» дегенді таңдаңыз.
          </p>
          <p>
            <strong>iPhone / iPad (Safari):</strong> төмендегі «Бөлісу» белгісін басып, «Басты экранға қосу» дегенді таңдаңыз.
          </p>
          <p>
            <strong>Компьютер:</strong> мекенжай жолағындағы орнату белгісін немесе браузер мәзіріндегі «Қосымшаны орнату» дегенді басыңыз.
          </p>
        </div>
      </Modal>
    </>
  );
}
