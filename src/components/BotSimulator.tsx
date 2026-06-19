/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Mic, Sparkles, Receipt, RefreshCw, Smartphone } from 'lucide-react';
// @ts-ignore
import AppLogo from '../assets/images/total_finance_logo_1781882128876.jpg';

interface QuickCommand {
  label: string;
  command: string;
}

interface Message {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: Date;
  isVoice?: boolean;
}

interface BotSimulatorProps {
  telegramId: string;
  onBotActivity: () => void; // Refresh dashboard when bot records state changes
}

export default function BotSimulator({ telegramId, onBotActivity }: BotSimulatorProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'init_1',
      sender: 'bot',
      text: `👋 Welcome to Expense Companion bot! \n\nI am your powerful personal finance assistant . Help you Keep tracks of all your cashflows naturally without closing Telegram.\n\n💡 *Try clicking a Quick Command tag below to test NLP parsing and live DB updates!*`,
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const quickActions: QuickCommand[] = [
    { label: 'Start Bot', command: '/start' },
    { label: 'Check Balance', command: '/balance' },
    { label: 'Weekly Summary', command: '/week' },
    { label: 'Outflows Bar-Chart', command: '/stats' },
    { label: 'Show active pipelines', command: '/wallets' },
  ];

  const quickInputPresets = [
    'Bought rice 6k from Opay',
    'Uber ride 3500 cash today',
    'Spent 15k on shopping from PalmPay',
    'Salary 350k into Opay',
    'How much is left in Opay?',
    'Can I afford a laptop based on my wallet holdings?',
    'What was my biggest expense this month?',
    '[Voice Note] I spent 8500 on dinner at Coldstone on my Bank card',
  ];

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping]);

  const handleSend = async (textToSend: string, isVoice = false) => {
    if (!textToSend.trim()) return;

    const userMsg: Message = {
      id: 'msg_' + Math.random().toString(36).substring(2, 9),
      sender: 'user',
      text: textToSend,
      timestamp: new Date(),
      isVoice,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsTyping(true);

    try {
      // call simulate API
      const res = await fetch('/api/bot/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: isVoice ? `[voice note] ${textToSend}` : textToSend,
          telegram_id: telegramId,
          first_name: 'Alex Sterling', // Matching simulator seed
        }),
      });

      const data = await res.json();
      setIsTyping(false);

      if (data.reply) {
        setMessages((prev) => [
          ...prev,
          {
            id: 'reply_' + Math.random().toString(36).substring(2, 9),
            sender: 'bot',
            text: data.reply,
            timestamp: new Date(),
          },
        ]);
        // Trigger dashboard updates
        onBotActivity();
      }
    } catch (e) {
      setIsTyping(false);
      console.error(e);
      setMessages((prev) => [
        ...prev,
        {
          id: 'err_' + Math.random().toString(36).substring(2, 9),
          sender: 'bot',
          text: `⚠️ *Connection Delay on Gemini API/Server poller.*\nEnsure you have configured your environment credentials properly.`,
          timestamp: new Date(),
        },
      ]);
    }
  };

  const renderMarkdown = (text: string) => {
    // Process bullet points and bold formatting for simple Telegram telegram styled text
    return text.split('\n').map((line, i) => {
      let content = line;
      // Bold Markdown replacement
      content = content.replace(/\*(.*?)\*/g, '<strong class="font-bold text-gray-900">$1</strong>');
      content = content.replace(/`(.*?)`/g, '<code class="bg-gray-100 text-indigo-700 px-1.5 py-0.5 rounded font-mono text-xs font-semibold border border-gray-200/50">$1</code>');
      
      return (
        <p
          key={i}
          className="text-sm leading-relaxed mb-1 text-gray-800"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      );
    });
  };

  return (
    <div id="telegram-sim-box" className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm flex flex-col h-[650px]">
      {/* Header */}
      <div className="bg-[#F9FAFB] border-b border-gray-100 p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-full flex items-center justify-center shadow-sm overflow-hidden p-0.5">
              <img src={AppLogo} className="w-full h-full object-cover rounded-full" referrerPolicy="no-referrer" alt="Bot Logo" />
            </div>
            <span className="absolute bottom-0 right-0 w-3 h-3 bg-emerald-500 border-2 border-white rounded-full" />
          </div>
          <div>
            <h3 className="font-bold text-gray-950 text-sm flex items-center gap-1.5">
              TotalFinance Bot
              <span className="text-[10px] bg-blue-55 text-blue-700 border border-blue-100 px-1.5 py-0.5 rounded font-mono font-semibold">
                TELEGRAM SIM
              </span>
            </h3>
            <span className="text-xs text-gray-500">Online • Active AI Parser</span>
          </div>
        </div>
        <button
          onClick={() => {
            setMessages([
              {
                id: 'restart_welcome',
                sender: 'bot',
                text: `🔄 *History Flushed.*\nReady for fresh transactions! Try: \`Bought Pizza 3k from cash\``,
                timestamp: new Date(),
              },
            ]);
            onBotActivity();
          }}
          className="p-2 text-gray-400 hover:text-gray-950 hover:bg-gray-100 rounded-xl transition-all cursor-pointer"
          title="Clear Chat History"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-[#FAFAFA]">
        {messages.map((m) => (
          <div key={m.id} className={`flex gap-3 max-w-[85%] ${m.sender === 'user' ? 'ml-auto flex-row-reverse' : ''}`}>
            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${m.sender === 'user' ? 'bg-gray-200 text-gray-800' : 'bg-indigo-50 text-indigo-700'}`}>
              {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
            </div>
            <div className={`rounded-2xl px-4 py-3 shadow-sm border ${
              m.sender === 'user'
                ? m.isVoice
                  ? 'bg-emerald-50 border-emerald-100 text-emerald-950 rounded-tr-none'
                  : 'bg-indigo-50/50 border-indigo-100/60 text-gray-800 rounded-tr-none'
                : 'bg-white border-gray-100 text-gray-800 rounded-tl-none'
            }`}>
              {m.isVoice && (
                <div className="flex items-center gap-1.5 text-xs text-emerald-700 mb-1 font-bold">
                  <Mic className="w-3.5 h-3.5 animate-pulse" />
                  Voice Note Transcribed:
                </div>
              )}
              <div className="space-y-1">{renderMarkdown(m.text)}</div>
              <span className="block text-[9px] text-gray-400 text-right mt-1.5 font-mono">
                {m.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>
        ))}

        {isTyping && (
          <div className="flex gap-3 max-w-[85%]">
            <div className="w-8 h-8 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div className="bg-white border border-gray-150 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm flex items-center gap-1.5">
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-2 h-2 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      {/* Quick Action bar */}
      <div className="px-4 py-2.5 bg-[#F9FAFB] border-t border-gray-100 overflow-x-auto flex gap-1.5 scrollbar-hide shrink-0">
        {quickActions.map((act) => (
          <button
            key={act.label}
            onClick={() => handleSend(act.command)}
            className="shrink-0 text-[11px] font-semibold bg-white hover:bg-gray-50 text-indigo-600 hover:text-indigo-700 border border-gray-205 border-gray-200 px-3 py-1 rounded-full transition-colors cursor-pointer"
          >
            {act.command}
          </button>
        ))}
      </div>

      {/* Quick Input Preset tags */}
      <div className="px-4 py-2 bg-[#F9FAFB] border-t border-gray-100 flex flex-col gap-1.5 shrink-0">
        <span className="text-[10px] uppercase font-bold tracking-wider text-gray-400 font-mono">
          Instant User NLP Voice & Text Statements:
        </span>
        <div className="flex overflow-x-auto gap-1.5 scrollbar-hide py-0.5">
          {quickInputPresets.map((pr) => {
            const isVoice = pr.startsWith('[Voice Note]');
            const cleanText = isVoice ? pr.replace('[Voice Note]', '').trim() : pr;
            return (
              <button
                key={pr}
                onClick={() => handleSend(cleanText, isVoice)}
                className={`shrink-0 text-xs px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
                  isVoice
                    ? 'bg-emerald-50 hover:bg-emerald-100/80 border-emerald-100/80 text-emerald-700 hover:text-emerald-800 font-medium'
                    : 'bg-white hover:bg-gray-50 border-gray-200 text-gray-600 hover:text-gray-900'
                }`}
              >
                {isVoice ? '🎙️ ' : '✍️ '} {isVoice ? cleanText.substring(0, 20) + '...' : clipt(pr, 28)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Input bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!input.trim()) return;
          handleSend(input);
        }}
        className="p-3 bg-[#F9FAFB] border-t border-gray-100 flex gap-2 shrink-0"
      >
        <input
          type="text"
          className="flex-1 bg-white text-sm text-gray-900 placeholder-gray-400 rounded-xl px-4 py-3 border border-gray-200 focus:outline-none focus:border-indigo-500 font-medium"
          placeholder="Log expense or talk to AI Coach..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="bg-indigo-600 hover:bg-indigo-500 text-white disabled:bg-gray-100 disabled:text-gray-400 p-3 rounded-xl transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4.5 h-4.5" />
        </button>
      </form>
    </div>
  );
}

function clipt(str: string, len: number) {
  return str.length > len ? str.substring(0, len) + '...' : str;
}
