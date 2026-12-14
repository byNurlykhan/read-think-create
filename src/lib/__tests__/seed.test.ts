import { describe, expect, it } from 'vitest';
import { verifySecret } from '../crypto';
import { DEMO_INFO } from '../demo';
import { createSeed } from '../seed';
import { getRank } from '../progress';

describe('демо-дерекқор', () => {
  it('5 «А» сыныбын, оқушыларды және кітаптарды дайындайды', async () => {
    const { state, mediaBlobs } = await createSeed();
    expect(state.classes).toHaveLength(1);
    expect(state.classes[0].name).toBe(DEMO_INFO.className);
    expect(state.students).toHaveLength(8);
    expect(state.books).toHaveLength(2);
    expect(state.media).toHaveLength(6);
    expect(mediaBlobs.size).toBe(6);
    const aisha = state.students.find((student) => student.id === 'st-1');
    expect(aisha).toBeDefined();
    expect(getRank(aisha?.xp ?? 0).current.title).toBe('Зерек оқырман');
    expect(state.classes[0].leafCount).toBe(12);
  });

  it('мұғалім мен сынып құпиясөздерін тек хэш түрінде сақтайды', async () => {
    const { state } = await createSeed();
    expect(state.teachers[0].passwordHash).not.toBe(DEMO_INFO.teacherPassword);
    expect(state.classes[0].codeHash).not.toBe(DEMO_INFO.classCode);
    expect(
      await verifySecret(DEMO_INFO.teacherPassword, {
        hash: state.teachers[0].passwordHash,
        salt: state.teachers[0].passwordSalt,
      }),
    ).toBe(true);
    expect(
      await verifySecret(DEMO_INFO.classCode, {
        hash: state.classes[0].codeHash,
        salt: state.classes[0].codeSalt,
      }),
    ).toBe(true);
    expect(
      await verifySecret('0000', {
        hash: state.classes[0].codeHash,
        salt: state.classes[0].codeSalt,
      }),
    ).toBe(false);
  });
});
