'use client';

import { useState, useEffect, useRef } from 'react';

const WAKE_WORDS = ['aira', 'ayra', 'ira', 'आयरा', 'आईरा', 'heera', 'hira', 'हीरा'];
const GO_AHEAD_REGEX = /(go\s*ahead|कर\s*दो|चला\s*दो|करो|fast|भेजो|गो\s*अहेड)$/i;

export default function VoiceAutomationPanel() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [aiStatus, setAiStatus] = useState('Idle');
  const [logs, setLogs] = useState([]);
  const [systemMetrics, setSystemMetrics] = useState({
    activeTask: 'Continuous Standby',
    connectedDevice: 'Main Workstation',
    lastCommand: 'None'
  });

  const recognitionRef = useRef(null);
  const isExecutingRef = useRef(false);
  const silenceTimerRef = useRef(null);
  const restartTimerRef = useRef(null);

  useEffect(() => {
    setLogs([
      { id: 1, text: 'Aira initialized. Wake: "Aira" / "Heera" | Response ready.', time: new Date().toLocaleTimeString() }
    ]);

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'hi-IN';

      recognition.onresult = (event) => {
        let currentTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          currentTranscript += event.results[i][0].transcript;
        }
        setTranscript(currentTranscript);

        const lower = currentTranscript.trim().toLowerCase();
        const matchedWake = WAKE_WORDS.find((w) => lower.startsWith(w.toLowerCase()) || lower.includes(w.toLowerCase()));

        if (matchedWake && !isExecutingRef.current) {
          let cleanCommand = lower.replace(new RegExp(`^.*?(${WAKE_WORDS.join('|')})`, 'i'), '').trim();

          // Check if "go ahead" or "गो अहेड" is present at the end
          if (GO_AHEAD_REGEX.test(cleanCommand)) {
            clearTimeout(silenceTimerRef.current);
            cleanCommand = cleanCommand.replace(GO_AHEAD_REGEX, '').trim();
            if (cleanCommand.length > 1) {
              isExecutingRef.current = true;
              executeCommand(cleanCommand);
            }
          } else {
            // Auto trigger 1 second after you stop speaking
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = setTimeout(() => {
              if (!isExecutingRef.current && cleanCommand.length > 2) {
                isExecutingRef.current = true;
                executeCommand(cleanCommand);
              }
            }, 450);
          }
        }
      };

      recognition.onend = () => {
        if (isListening) {
          clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            try {
              recognition.start();
            } catch (e) {}
          }, 400);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'no-speech' || event.error === 'network') {
          if (isListening) {
            clearTimeout(restartTimerRef.current);
            restartTimerRef.current = setTimeout(() => {
              try {
                recognition.abort();
                recognition.start();
              } catch (e) {}
            }, 800);
          }
        }
      };

      recognitionRef.current = recognition;
    }
  }, [isListening]);

  const speakVoice = (text) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();

    const selectedVoice =
      voices.find((v) => v.name.includes('Google हिन्दी')) ||
      voices.find((v) => v.lang === 'hi-IN' && !v.name.toLowerCase().includes('male')) ||
      voices.find((v) => v.name.includes('Swara') || v.name.includes('Heera') || v.name.includes('Neerja') || v.name.includes('Aditi')) ||
      voices.find((v) => v.lang === 'hi-IN') ||
      voices.find((v) => v.lang === 'en-IN' && !v.name.toLowerCase().includes('male')) ||
      voices.find((v) => v.lang === 'en-IN');

    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    } else {
      utterance.lang = 'hi-IN';
    }

    utterance.pitch = 1.2;
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Use Google Chrome.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      recognitionRef.current.stop();
      clearTimeout(silenceTimerRef.current);
      setAiStatus('Idle');
    } else {
      setIsListening(true);
      recognitionRef.current.start();
      setAiStatus('Listening for "Aira"...');
    }
  };

  const executeCommand = async (command) => {
    const timeStr = new Date().toLocaleTimeString();
    setAiStatus('Aira Processing...');

    setSystemMetrics((prev) => ({
      ...prev,
      lastCommand: command,
      activeTask: `Action: "${command}"`
    }));

    setLogs((prev) => [
      { id: Date.now(), text: `Voice: "${command}"`, time: timeStr },
      ...prev
    ]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: command }),
      });

      const data = await res.json();
      const aiReply = data.reply || data.error || 'Ji, theek hai.';

      setAiStatus('Standby (Listening)');
      setLogs((prev) => [
        { id: Date.now() + 1, text: `Aira: ${aiReply}`, time: new Date().toLocaleTimeString() },
        ...prev
      ]);

      speakVoice(aiReply);
    } catch (err) {
      console.error(err);
      setAiStatus('Error');
    } finally {
      setTimeout(() => {
        isExecutingRef.current = false;
        setTranscript('');
      }, 1000);
    }
  };

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 flex flex-col items-center">
      <div className="w-full max-w-5xl flex flex-col md:flex-row justify-between items-start md:items-center pb-6 border-b border-slate-800 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-pink-400 via-purple-400 to-indigo-400 bg-clip-text text-transparent">
            AIRA (आयरा) • Voice Automation Hub
          </h1>
          <p className="text-slate-400 text-sm mt-1">Multi-device real-time AI automation dashboard</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-3 w-3 relative">
            <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isListening ? 'bg-pink-400' : 'bg-slate-400'}`}></span>
            <span className={`relative inline-flex rounded-full h-3 w-3 ${isListening ? 'bg-pink-500' : 'bg-slate-500'}`}></span>
          </span>
          <span className="text-sm font-medium text-slate-300">Status: {aiStatus}</span>
        </div>
      </div>

      <div className="w-full max-w-5xl grid grid-cols-1 md:grid-cols-3 gap-6 my-8">
        <div className="md:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between shadow-xl">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-pink-400">Continuous Voice Listener</span>
            <h2 className="text-xl font-semibold text-slate-200 mt-1">Say "Aira..." anytime</h2>
            <div className="min-h-[100px] mt-4 p-4 rounded-xl bg-slate-950/80 border border-slate-800 text-slate-300 text-sm">
              {transcript ? (
                <p className="text-slate-100 font-medium">"{transcript}"</p>
              ) : (
                <p className="text-slate-500 italic">Listening... Say "Aira, AC band kar do" or "Aira, kya chal raha hai go ahead"...</p>
              )}
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={toggleListening}
              className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-semibold flex items-center justify-center gap-3 transition-all duration-200 shadow-lg ${
                isListening
                  ? 'bg-rose-600 hover:bg-rose-500 text-white shadow-rose-900/30'
                  : 'bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white shadow-purple-900/30'
              }`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 003-3V5a3 3 0 10-6 0v6a3 3 0 003 3z" />
              </svg>
              {isListening ? 'Pause Continuous Mode' : 'Start Continuous Aira Mode'}
            </button>
            <span className="text-xs text-slate-400">Instant Direct Voice Response</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">System Telemetry</span>
            <h2 className="text-xl font-semibold text-slate-200 mt-1">Active Pipeline</h2>
            <div className="space-y-4 mt-6">
              <div>
                <p className="text-xs text-slate-500 font-medium">CURRENT TASK</p>
                <p className="text-sm font-semibold text-slate-300 mt-0.5 truncate">{systemMetrics.activeTask}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">LAST COMMAND</p>
                <p className="text-sm font-semibold text-slate-300 mt-0.5 truncate">{systemMetrics.lastCommand}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">ACTIVE NODE</p>
                <p className="text-sm font-semibold text-slate-300 mt-0.5">{systemMetrics.connectedDevice}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <h3 className="text-base font-semibold text-slate-200 mb-4 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-pink-500"></span>
          Execution & Audit Logs
        </h3>
        <div className="max-h-60 overflow-y-auto space-y-2.5 pr-2">
          {logs.map((log) => (
            <div key={log.id} className="flex justify-between items-center bg-slate-950/60 border border-slate-800/80 px-4 py-2.5 rounded-lg text-xs">
              <span className="text-slate-300 font-mono">{log.text}</span>
              <span className="text-slate-500 ml-4 font-mono">{log.time}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}