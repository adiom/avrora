"""
Python микросервис для транскрипции аудио
Использует Google Speech Recognition (бесплатно)
"""

import os
import tempfile
import subprocess
from flask import Flask, request, jsonify
import speech_recognition as sr

app = Flask(__name__)

@app.route('/health', methods=['GET'])
def health():
    """Проверка работоспособности сервиса"""
    return jsonify({'status': 'ok'})

@app.route('/transcribe', methods=['POST'])
def transcribe():
    """Транскрибирует аудио через Google Speech Recognition"""
    
    if 'audio' not in request.files:
        return jsonify({'error': 'No audio file provided'}), 400
    
    audio_file = request.files['audio']
    
    try:
        recognizer = sr.Recognizer()
        
        # Сохраняем временный файл
        with tempfile.NamedTemporaryFile(delete=False, suffix='.ogg') as ogg_file:
            audio_file.save(ogg_file.name)
            ogg_path = ogg_file.name
        
        # Конвертируем OGG в WAV (Google Speech лучше работает с WAV)
        wav_path = ogg_path.replace('.ogg', '.wav')
        
        try:
            subprocess.run([
                'ffmpeg', '-i', ogg_path,
                '-ar', '16000',  # 16kHz sample rate
                '-ac', '1',      # mono
                wav_path
            ], check=True, capture_output=True, stderr=subprocess.PIPE)
        except subprocess.CalledProcessError as e:
            print(f"FFmpeg conversion error: {e.stderr.decode()}")
            os.remove(ogg_path)
            return jsonify({'error': 'Audio conversion failed'}), 500
        
        # Распознаем речь
        try:
            with sr.AudioFile(wav_path) as source:
                # Убираем шум
                recognizer.adjust_for_ambient_noise(source, duration=0.5)
                audio_data = recognizer.record(source)
                
                # Используем Google Speech Recognition
                text = recognizer.recognize_google(
                    audio_data,
                    language='ru-RU',  # русский язык
                    show_all=False
                )
                
                print(f"Audio transcription successful: {text[:50]}...")
                return jsonify({'text': text, 'success': True})
                
        except sr.UnknownValueError:
            print("Google Speech Recognition could not understand audio")
            return jsonify({'error': 'Could not understand audio', 'success': False}), 400
        except sr.RequestError as e:
            print(f"Google Speech Recognition error: {e}")
            return jsonify({'error': f'Speech recognition service error: {e}', 'success': False}), 500
        finally:
            # Удаляем временные файлы
            try:
                os.remove(ogg_path)
                os.remove(wav_path)
            except OSError:
                pass
                
    except Exception as e:
        print(f"Error during audio transcription: {e}")
        return jsonify({'error': str(e), 'success': False}), 500

if __name__ == '__main__':
    port = int(os.getenv('PORT', 5001))
    print(f"Starting audio transcription service on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)

