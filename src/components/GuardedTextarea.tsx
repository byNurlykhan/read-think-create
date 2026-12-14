import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type ForwardedRef,
  type TextareaHTMLAttributes,
} from 'react';
import { TypingTracker } from '../lib/typing';
import type { TypingStats } from '../lib/types';
import { Icon } from './Icon';

export interface GuardedTextareaHandle {
  getStats: (value: string) => TypingStats;
}

interface GuardedTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> {
  value: string;
  onChange: (value: string) => void;
}

const BLOCKED_INPUT_TYPES = new Set([
  'insertFromPaste',
  'insertFromDrop',
  'insertFromPasteAsQuotation',
  'insertFromYank',
]);

function GuardedTextareaInner(
  {
    value,
    onChange,
    rows = 5,
    placeholder,
    maxLength,
    disabled,
    ...rest
  }: GuardedTextareaProps,
  ref: ForwardedRef<GuardedTextareaHandle>,
) {
  const trackerRef = useRef(new TypingTracker());
  const lastLengthRef = useRef(value.length);
  const noticeTimerRef = useRef<number | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    lastLengthRef.current = value.length;
  }, [value]);

  useEffect(
    () => () => {
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    },
    [],
  );

  useImperativeHandle(
    ref,
    () => ({
      getStats: (currentValue: string) => trackerRef.current.getStats(currentValue),
    }),
    [],
  );

  const showBlockedNotice = () => {
    trackerRef.current.markBlockedAttempt();
    setNotice('Қоюға болмайды — мәтінді өз сөзіңмен жаз!');
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(''), 2800);
  };

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const nextValue = event.target.value;
    trackerRef.current.recordInput(lastLengthRef.current, nextValue.length);
    lastLengthRef.current = nextValue.length;
    onChange(nextValue);
  };

  return (
    <div className={`guard-field ${notice ? 'guard-field--notice' : ''}`.trim()}>
      <textarea
        {...rest}
        rows={rows}
        value={value}
        onChange={handleChange}
        placeholder={placeholder}
        maxLength={maxLength}
        disabled={disabled}
        spellCheck
        onPaste={(event) => {
          event.preventDefault();
          showBlockedNotice();
        }}
        onDrop={(event) => {
          event.preventDefault();
          showBlockedNotice();
        }}
        onDragOver={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
        onBeforeInput={(event) => {
          const native = event.nativeEvent as InputEvent;
          if (native.inputType && BLOCKED_INPUT_TYPES.has(native.inputType)) {
            event.preventDefault();
            showBlockedNotice();
          }
        }}
        onKeyDown={(event) => {
          if (event.key.length === 1) trackerRef.current.markKey();
        }}
      />
      <p className="guard-field__note" role="status">
        {notice ? (
          <>
            <Icon name="alert" size={17} />
            <span>{notice}</span>
          </>
        ) : (
          <>
            <Icon name="lock" size={16} />
            <span>Қою, сүйреу және оң жақ батырма мәзірі өшірілген.</span>
          </>
        )}
      </p>
    </div>
  );
}

export const GuardedTextarea = forwardRef<GuardedTextareaHandle, GuardedTextareaProps>(
  GuardedTextareaInner,
);
