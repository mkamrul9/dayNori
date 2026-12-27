'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { CAPTURE_MAX_CHARS } from '@daynori/domain';
import { Icon } from '@daynori/ui-web';
import { isSpeechSupported, startListening, type SpeechSession } from './speech';

export interface NoriComposerProps {
  onSend: (text: string) => void;
  placeholder: string;
  autoFocus?: boolean;
  /** Lets an example fill the box so it can be edited before sending. */
  draft?: { text: string; version: number };
}

export function NoriComposer({ onSend, placeholder, autoFocus = false, draft }: NoriComposerProps) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const hintId = useId();
  // Read after mounting, so the server and the first browser render agree.
  const [canSpeak, setCanSpeak] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speechProblem, setSpeechProblem] = useState<string | null>(null);
  const session = useRef<SpeechSession | null>(null);

  useEffect(() => {
    setCanSpeak(isSpeechSupported());
    return () => session.current?.cancel();
  }, []);

  useEffect(() => {
    if (autoFocus) field.current?.focus();
  }, [autoFocus]);

  useEffect(() => {
    if (!draft || draft.version === 0) return;
    setText(draft.text);
    field.current?.focus();
  }, [draft]);

  useEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [text]);

  const submit = () => {
    if (!text.trim()) return;
    onSend(text);
    setText('');
    field.current?.focus();
  };

  const toggleListening = () => {
    if (isListening) {
      session.current?.stop();
      return;
    }
    setSpeechProblem(null);
    session.current = startListening({
      onHearing: setText,
      onDone: (heard, problem) => {
        session.current = null;
        setIsListening(false);
        setSpeechProblem(heard ? null : problem);
        setText('');
        // Spoken words are filed straight away; every entry has Undo.
        if (heard) onSend(heard);
      },
    });
    setIsListening(session.current !== null);
  };

  return (
    <>
      <form
        className="nori-composer"
        data-listening={isListening || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <textarea
          ref={field}
          rows={1}
          value={text}
          maxLength={CAPTURE_MAX_CHARS}
          placeholder={isListening ? 'Listening…' : placeholder}
          readOnly={isListening}
          aria-label="Message Nori"
          aria-describedby={hintId}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            // On a touch keyboard Return adds a line, so several things can go in one message.
            const touch = window.matchMedia('(pointer: coarse)').matches;
            if (
              event.key === 'Enter' &&
              !event.shiftKey &&
              !touch &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <span id={hintId} className="visually-hidden">
          Put each thing on its own line, or separate them with commas.
        </span>
        {canSpeak && (isListening || !text.trim()) ? (
          <button
            type="button"
            aria-label={isListening ? 'Stop listening' : 'Talk to Nori'}
            onClick={toggleListening}
          >
            <Icon name={isListening ? 'check' : 'microphone'} size={20} />
          </button>
        ) : (
          <button type="submit" aria-label="Send to Nori" disabled={!text.trim()}>
            <Icon name="arrow-up" size={20} />
          </button>
        )}
      </form>
      {isListening || speechProblem ? (
        <p className="nori-speech" role="status">
          {speechProblem ??
            'Your browser turns speech into text, and may use its own online service to do it.'}
        </p>
      ) : null}
    </>
  );
}
