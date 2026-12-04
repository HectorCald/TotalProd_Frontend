import apiClient from '../config/apiClient';

class chatbotService {
  static async obtenerCuota() {
    try {
      const response = await apiClient.request(
        '/chatbot/cuota',
        { method: 'GET' },
        false,
        false
      );
      const data = await response.json();

      if (!response.ok || !data?.success) {
        return null;
      }

      return data.data;
    } catch {
      return null;
    }
  }

  static async enviarMensaje(mensaje, { onProgress, signal } = {}) {
    let reader = null;
    try {
      const payload = { mensaje, stream: true };

      const response = await apiClient.request(
        '/chatbot',
        {
          method: 'POST',
          headers: {
            Accept: 'text/event-stream'
          },
          body: JSON.stringify(payload),
          ...(signal ? { signal } : {})
        },
        true,
        true
      );

      const contentType = response.headers.get('content-type') || '';

      if (contentType.includes('text/event-stream') && response.body) {
        reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let resultadoFinal = null;

        while (true) {
          if (signal?.aborted) {
            await reader.cancel().catch(() => {});
            return {
              success: false,
              aborted: true,
              message: 'Consulta detenida por el usuario.'
            };
          }

          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const eventos = buffer.split('\n\n');
          buffer = eventos.pop() || '';

          for (const bloque of eventos) {
            const lineaData = bloque
              .split('\n')
              .find((l) => l.startsWith('data: '));
            if (!lineaData) continue;

            try {
              const evento = JSON.parse(lineaData.slice(6));
              if (evento.type === 'status' && evento.message) {
                onProgress?.(evento.message);
              } else if (evento.type === 'done') {
                resultadoFinal = {
                  success: true,
                  message: evento.message,
                  data: evento.data,
                  cuota: evento.data?.cuota || null
                };
              } else if (evento.type === 'error') {
                resultadoFinal = {
                  success: false,
                  message: evento.message || 'Error al procesar el mensaje'
                };
              }
            } catch {
              // Ignorar fragmentos JSON incompletos
            }
          }
        }

        if (resultadoFinal) {
          return resultadoFinal;
        }
      }

      const data = await response.json();

      if (!response.ok) {
        return {
          success: false,
          message: data?.message || 'Error al comunicarse con el chatbot'
        };
      }

      return {
        ...data,
        cuota: data?.data?.cuota || null
      };
    } catch (error) {
      if (reader) {
        reader.cancel().catch(() => {});
      }
      if (signal?.aborted || error?.name === 'AbortError') {
        return {
          success: false,
          aborted: true,
          message: 'Consulta detenida por el usuario.'
        };
      }
      return {
        success: false,
        message: error.message || 'Error de conexión con el servidor'
      };
    }
  }
}

export default chatbotService;
