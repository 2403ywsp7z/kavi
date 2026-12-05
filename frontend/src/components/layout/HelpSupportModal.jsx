import React from 'react';
import { useKavi } from '../../context/KaviContext';
import { Badge, Button, Modal } from '../ui/Primitives';

const HELP_ITEMS = [
  ['Voice assistant', 'Choose English, Hindi, or Marathi, then start the microphone. Press Space to toggle the microphone.'],
  ['Bookings', 'Kavi checks available times and asks you to confirm before it saves a booking.'],
  ['Meeting capture', 'Select Meeting mode, share the browser tab audio, and tell participants before recording.'],
  ['Privacy', 'Appointment access must use the workspace login configured for this deployment.'],
];

export function HelpSupportModal() {
  const { helpOpen, setHelpOpen } = useKavi();

  return (
    <Modal
      open={helpOpen}
      onClose={() => setHelpOpen(false)}
      title="Help & Support"
      subtitle="Using Kavi Voice Intelligence"
      maxWidth="max-w-xl"
      footer={<Button variant="primary" onClick={() => setHelpOpen(false)}>Close</Button>}
    >
      <div className="space-y-3">
        {HELP_ITEMS.map(([title, description], index) => (
          <section key={title} className="rounded-xl border border-[#262626] bg-[#141414] p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-medium text-[#F2F2F2]">{title}</h3>
              {index === 0 && <Badge variant="success">Ready</Badge>}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#9A9A9A]">{description}</p>
          </section>
        ))}
      </div>
    </Modal>
  );
}
