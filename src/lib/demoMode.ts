const DEMO_FLAG = 'rtc-public-demo';

export type DemoRole = 'student' | 'teacher';

/** QR сілтемесіндегі ?demo=student не ?demo=teacher. Табылса, белгіні сессияға жазады. */
export function readDemoRequest(): DemoRole | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const role = params.get('demo');
    if (role === 'student' || role === 'teacher') {
      sessionStorage.setItem(DEMO_FLAG, '1');
      return role;
    }
  } catch {
    // sessionStorage жоқ
  }
  return null;
}

/** Бұл бетте көпшілікке арналған демо ашық па. Нағыз дерекқорға мүлде тимейді. */
export function isPublicDemo(): boolean {
  try {
    return sessionStorage.getItem(DEMO_FLAG) === '1' || new URLSearchParams(window.location.search).has('demo');
  } catch {
    return false;
  }
}

export function exitPublicDemo(): void {
  try {
    sessionStorage.removeItem(DEMO_FLAG);
  } catch {
    // ignore
  }
  window.location.href = `${import.meta.env.BASE_URL || '/'}`;
}
