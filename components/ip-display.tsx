'use client';

import { useEffect, useState } from 'react';

export function IPDisplay() {
  const [localIP, setLocalIP] = useState<string>('Загрузка...');
  const [publicIP, setPublicIP] = useState<string>('Загрузка...');
  const [hostname, setHostname] = useState<string>('Загрузка...');

  useEffect(() => {
    // Получаем локальный IP через WebRTC
    const getLocalIP = async () => {
      try {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });

        pc.createDataChannel('');

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            const candidate = event.candidate.candidate;
            const ipMatch = candidate.match(/([0-9]{1,3}(\.[0-9]{1,3}){3})/);
            if (ipMatch && !ipMatch[1].startsWith('127.')) {
              setLocalIP(ipMatch[1]);
              pc.close();
            }
          }
        };
      } catch (error) {
        console.error('Ошибка получения локального IP:', error);
        setLocalIP('Не удалось определить');
      }
    };

    // Получаем публичный IP
    const getPublicIP = async () => {
      try {
        const response = await fetch('https://api.ipify.org?format=json');
        const data = await response.json();
        setPublicIP(data.ip);
      } catch (error) {
        console.error('Ошибка получения публичного IP:', error);
        setPublicIP('Не удалось определить');
      }
    };

    getLocalIP();
    getPublicIP();

    // Получаем hostname
    setHostname(window.location.hostname);
  }, []);

  return (
    <div className="fixed bottom-4 right-4 bg-black/80 text-white text-xs p-2 rounded-lg backdrop-blur-sm border border-white/20">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <span className="text-gray-300">Локальный IP:</span>
          <span className="font-mono text-green-400">{localIP}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-gray-300">Публичный IP:</span>
          <span className="font-mono text-blue-400">{publicIP}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-gray-300">Hostname:</span>
          <span className="font-mono text-yellow-400">
            {hostname}
          </span>
        </div>
      </div>
    </div>
  );
}
