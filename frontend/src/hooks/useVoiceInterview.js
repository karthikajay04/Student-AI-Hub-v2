// frontend/src/hooks/useVoiceInterview.js
import { useCallback, useEffect, useRef, useState } from "react";

export function useVoiceInterview({ onTranscript }) {
  const SpeechRecognition =
    typeof window !== "undefined"
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const sttSupported = Boolean(SpeechRecognition);
  const ttsSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  const [listening, setListening] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const recognitionRef = useRef(null);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setListening(false);
  }, []);

  const toggleListening = useCallback(() => {
    if (!sttSupported) return;
    if (listening) {
      stopListening();
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript || "")
        .join(" ")
        .trim();
      if (transcript && onTranscript) {
        onTranscript(transcript);
      }
    };

    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  }, [sttSupported, listening, stopListening, SpeechRecognition, onTranscript]);

  const speak = useCallback(
    (text) => {
      if (!ttsSupported || !autoSpeak || !text) return;
      try {
        window.speechSynthesis.cancel();
        // Strip markdown syntax before speaking
        const clean = String(text)
          .replace(/```[\s\S]*?```/g, " code snippet ")
          .replace(/[*_#`>]/g, "")
          .slice(0, 800);
        const utter = new SpeechSynthesisUtterance(clean);
        utter.rate = 1.04;
        window.speechSynthesis.speak(utter);
      } catch {}
    },
    [ttsSupported, autoSpeak]
  );

  useEffect(() => {
    return () => {
      stopListening();
      if (ttsSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
      }
    };
  }, [stopListening, ttsSupported]);

  return {
    sttSupported,
    ttsSupported,
    listening,
    autoSpeak,
    setAutoSpeak,
    toggleListening,
    speak,
  };
}
