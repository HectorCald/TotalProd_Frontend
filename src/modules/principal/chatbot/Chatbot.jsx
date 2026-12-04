import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import { BoxIcon } from 'boxicons-react';
import ModalLateral from '../../../components/common/modals/ModalLateral';
import Input from '../../../components/common/inputs/Input';
import BotonIcon from '../../../components/common/botones/BotonIcon';
import ModalGuiaChatbot from './modals/ModalGuiaChatbot';
import { useUser } from '../../../context/UserContext';
import { useEmployee } from '../../../context/EmployeeContext';
import chatbotService from '../../../services/chatbotService';
import styles from './Chatbot.module.css';

const STORAGE_PREFIX = 'chatbot_carlos_conversacion_';
const EXPIRACION_CHAT_MS = 24 * 60 * 60 * 1000;

const copiarAlPortapapeles = async (texto) => {
    const contenido = String(texto ?? '');
    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(contenido);
        return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = contenido;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
};

const MESES_LITERAL = [
    'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

const formatearFechaHoraLiteral = (fechaInput) => {
    const d = fechaInput instanceof Date ? fechaInput : new Date(fechaInput);
    if (isNaN(d.getTime())) return '';
    const dia = d.getDate();
    const mes = MESES_LITERAL[d.getMonth()];
    let horas = d.getHours();
    const minutos = String(d.getMinutes()).padStart(2, '0');
    const ampm = horas >= 12 ? 'PM' : 'AM';
    horas = horas % 12 || 12;
    return `${dia} de ${mes} • ${horas}:${minutos} ${ampm}`;
};

const obtenerMarcaTiempoActual = () => {
    const ahora = new Date();
    return {
        fechaIso: ahora.toISOString(),
        hora: formatearFechaHoraLiteral(ahora)
    };
};

const obtenerFechaInicioMemoria = () => {
    const hace30Dias = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    return `${hace30Dias.getDate()} de ${MESES_LITERAL[hace30Dias.getMonth()]} de ${hace30Dias.getFullYear()}`;
};

const construirMensajeBienvenida = (nombre) => ({
    id: 'bienvenida',
    texto: `¡Hola, ${nombre}! Qué gusto saludarte, soy Carlos, tu asistente en TotalProd. ¿En qué puedo ayudarte hoy?`,
    emisor: 'bot',
    ...obtenerMarcaTiempoActual()
});

const crearConversacionInicial = (nombreUsuario) => ({
    fechaInicio: new Date().toISOString(),
    mensajes: [construirMensajeBienvenida(nombreUsuario)]
});

export const tieneConversacionActiva = (usuarioId) => {
    try {
        const raw = localStorage.getItem(`${STORAGE_PREFIX}${usuarioId || 'default'}`);
        if (!raw) return false;
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.mensajes)) return false;
        const inicioMs = new Date(parsed.fechaInicio).getTime();
        if (!Number.isFinite(inicioMs) || (Date.now() - inicioMs) >= EXPIRACION_CHAT_MS) {
            return false;
        }
        return parsed.mensajes.some((m) => m.emisor === 'user');
    } catch {
        return false;
    }
};

const leerConversacionGuardada = (storageKey, nombreUsuario) => {
    try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && !Array.isArray(parsed) && Array.isArray(parsed.mensajes) && parsed.mensajes.length > 0) {
                const inicioMs = new Date(parsed.fechaInicio).getTime();
                const expirado = !Number.isFinite(inicioMs) || (Date.now() - inicioMs) >= EXPIRACION_CHAT_MS;
                if (!expirado) {
                    return {
                        fechaInicio: parsed.fechaInicio,
                        mensajes: parsed.mensajes
                    };
                }
            }
        }
        localStorage.removeItem(storageKey);
    } catch {
        try {
            localStorage.removeItem(storageKey);
        } catch {
            // Ignorar error de almacenamiento
        }
    }
    return crearConversacionInicial(nombreUsuario);
};

const interpolarColor = (c1, c2, t) => {
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    return `rgb(${r}, ${g}, ${b})`;
};

const obtenerColorCuota = (porcentaje) => {
    const p = Math.max(0, Math.min(100, Number(porcentaje) || 0));
    const primario = [45, 190, 161];   // #2dbea1
    const ambar = [245, 158, 11];      // #f59e0b
    const rojo = [239, 68, 68];        // #ef4444
    if (p <= 60) {
        return interpolarColor(primario, ambar, p / 60);
    }
    return interpolarColor(ambar, rojo, (p - 60) / 40);
};

const Chatbot = ({ isOpen, onClose, onCuotaChange }) => {
    const { user } = useUser();
    const { employee } = useEmployee();

    const nombreUsuario = useMemo(() => {
        if (employee) {
            return `${employee.first_name || ''} ${employee.last_name || ''}`.trim() || 'Empleado';
        }
        if (user) {
            return `${user.firstName || user.first_name || ''} ${user.lastName || user.last_name || ''}`.trim() || 'Usuario';
        }
        return 'Usuario';
    }, [user, employee]);

    const storageKey = useMemo(() => {
        const id = employee?.id || user?.id || 'default';
        return `${STORAGE_PREFIX}${id}`;
    }, [employee?.id, user?.id]);

    const [mensaje, setMensaje] = useState('');
    const [conversacion, setConversacion] = useState(() => leerConversacionGuardada(storageKey, nombreUsuario));
    const mensajes = conversacion.mensajes;
    const [escribiendo, setEscribiendo] = useState(false);
    const [estadoProgreso, setEstadoProgreso] = useState('Analizando tu consulta...');
    const [segundosTranscurridos, setSegundosTranscurridos] = useState('0.0');
    const [copiadoId, setCopiadoId] = useState(null);
    const [modalGuiaOpen, setModalGuiaOpen] = useState(false);
    const [cuota, setCuota] = useState({ used: 0, limit: 800, remaining: 800, porcentaje: 0, agotado: false });

    const fechaInicioMemoria = useMemo(() => obtenerFechaInicioMemoria(), []);
    const cuotaAgotada = Boolean(cuota?.agotado || cuota?.porcentaje >= 100 || cuota?.used >= cuota?.limit);
    const colorCuota = useMemo(() => obtenerColorCuota(cuota?.porcentaje), [cuota?.porcentaje]);

    useEffect(() => {
        onCuotaChange?.(cuota);
    }, [cuota, onCuotaChange]);

    const messagesEndRef = useRef(null);
    const activoRef = useRef(true);
    const timerRef = useRef(null);
    const copyTimerRef = useRef(null);
    const textareaRef = useRef(null);

    useEffect(() => {
        activoRef.current = true;
        return () => {
            activoRef.current = false;
            if (timerRef.current) clearInterval(timerRef.current);
            if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        };
    }, []);

    // Cargar o expirar conversación (24h) al cambiar de usuario o abrir el chat
    useEffect(() => {
        if (!isOpen && conversacion.mensajes.length > 0) return;
        const guardada = leerConversacionGuardada(storageKey, nombreUsuario);
        setConversacion({
            fechaInicio: guardada.fechaInicio,
            mensajes: guardada.mensajes.map((m) =>
                m.id === 'bienvenida'
                    ? { ...m, texto: construirMensajeBienvenida(nombreUsuario).texto }
                    : m
            )
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [storageKey, nombreUsuario, isOpen]);

    // Persistir conversación y fechaInicio en localStorage
    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(conversacion));
        } catch {
            // Ignorar errores de cuota de almacenamiento
        }
    }, [conversacion, storageKey]);

    useEffect(() => {
        if (!isOpen) return;
        let activo = true;
        chatbotService.obtenerCuota().then((data) => {
            if (activo && data) {
                setCuota(data);
            }
        });
        return () => {
            activo = false;
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [mensajes, escribiendo, estadoProgreso, isOpen]);

    useLayoutEffect(() => {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = '45px';
        const maxAltura = 115;
        const nuevaAltura = Math.max(45, Math.min(el.scrollHeight, maxAltura));
        el.style.height = `${nuevaAltura}px`;
        el.style.overflowY = el.scrollHeight > maxAltura ? 'auto' : 'hidden';
    }, [mensaje, isOpen]);

    const detenerSegundero = (inicioMs) => {
        if (timerRef.current) {
            clearInterval(timerRef.current);
            timerRef.current = null;
        }
        return ((Date.now() - inicioMs) / 1000).toFixed(1);
    };

    const handleCopiarMensaje = async (id, texto) => {
        if (!texto) return;
        try {
            await copiarAlPortapapeles(texto);
        } catch {
            return;
        }
        setCopiadoId(id);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => {
            if (activoRef.current) {
                setCopiadoId((prev) => (prev === id ? null : prev));
            }
        }, 1600);
    };

    const handleEnviar = async (e) => {
        e.preventDefault();
        const textoLimpio = mensaje.trim();
        if (!textoLimpio || escribiendo || cuotaAgotada) return;

        const nuevoMensajeUsuario = {
            id: `user-${Date.now()}`,
            texto: textoLimpio,
            emisor: 'user',
            ...obtenerMarcaTiempoActual()
        };

        const inicioMs = Date.now();
        setConversacion((prev) => ({
            ...prev,
            mensajes: [...prev.mensajes, nuevoMensajeUsuario]
        }));
        setMensaje('');
        setEstadoProgreso('Analizando tu consulta...');
        setSegundosTranscurridos('0.0');
        setEscribiendo(true);

        if (timerRef.current) clearInterval(timerRef.current);
        timerRef.current = setInterval(() => {
            if (activoRef.current) {
                setSegundosTranscurridos(((Date.now() - inicioMs) / 1000).toFixed(1));
            }
        }, 100);

        const res = await chatbotService.enviarMensaje(textoLimpio, {
            onProgress: (nuevoEstado) => {
                if (activoRef.current && nuevoEstado) {
                    setEstadoProgreso(nuevoEstado);
                }
            }
        });

        const duracionFinal = detenerSegundero(inicioMs);
        if (!activoRef.current) return;

        if (res?.cuota) {
            setCuota(res.cuota);
        } else {
            chatbotService.obtenerCuota().then((data) => {
                if (activoRef.current && data) setCuota(data);
            });
        }

        const textoRespuesta = res?.success && res?.data?.respuesta
            ? res.data.respuesta
            : (res?.message || 'No pude obtener una respuesta en este momento.');

        setConversacion((prev) => ({
            ...prev,
            mensajes: [
                ...prev.mensajes,
                {
                    id: `bot-${Date.now()}`,
                    texto: textoRespuesta,
                    emisor: 'bot',
                    ...obtenerMarcaTiempoActual(),
                    duracion: `${duracionFinal}s`
                }
            ]
        }));
        setEscribiendo(false);
    };

    return (
        <ModalLateral
            isOpen={isOpen}
            onClose={onClose}
            title={
                <span className={styles.modalTitleWrap}>
                    <span>CARLOS · ASISTENTE</span>
                    <span className={styles.betaBadge}>BETA</span>
                </span>
            }
            hideFooter
            contentStyle={{ paddingInline: 0 }}
        >
            <div className={styles.chatContainer}>
                <div className={styles.memoryNotice}>
                    <span className={styles.memoryNoticeText}>
                        Consultas independientes en tiempo real · Alcance por defecto: 30 días
                    </span>
                    <button
                        type="button"
                        className={styles.infoBtn}
                        onClick={() => setModalGuiaOpen(true)}
                        aria-label="Ver guía de uso del chatbot"
                        title="Guía de uso"
                    >
                        <BoxIcon name="info-circle" size={16} color="currentColor" />
                    </button>
                </div>

                <div className={styles.messagesArea}>
                    {mensajes.map((item) => {
                        const esUsuario = item.emisor === 'user';
                        return (
                            <div
                                key={item.id}
                                className={`${styles.messageRow} ${esUsuario ? styles.userRow : styles.botRow}`}
                            >
                                <div className={styles.bubbleWithTimer}>
                                    <div className={`${styles.bubble} ${esUsuario ? styles.userBubble : styles.botBubble}`}>
                                        {item.texto}
                                    </div>
                                    {!esUsuario && item.duracion && (
                                        <span className={styles.timerText}>{item.duracion}</span>
                                    )}
                                </div>
                                <div className={styles.metaRow}>
                                    <span className={styles.timestamp}>
                                        {item.fechaIso ? formatearFechaHoraLiteral(item.fechaIso) : item.hora}
                                    </span>
                                    <button
                                        type="button"
                                        className={`${styles.copyBtn} ${copiadoId === item.id ? styles.copyBtnCopied : ''}`}
                                        onClick={() => handleCopiarMensaje(item.id, item.texto)}
                                        aria-label="Copiar mensaje"
                                        title={copiadoId === item.id ? 'Copiado' : 'Copiar'}
                                    >
                                        <BoxIcon name={copiadoId === item.id ? 'check' : 'copy'} size={13} color="currentColor" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}

                    {escribiendo && (
                        <div className={`${styles.messageRow} ${styles.botRow}`}>
                            <div className={styles.bubbleWithTimer}>
                                <div className={`${styles.bubble} ${styles.botBubble} ${styles.typingBubble}`} aria-label={estadoProgreso}>
                                    <div className={styles.dotsGroup}>
                                        <span className={styles.dot} />
                                        <span className={styles.dot} />
                                        <span className={styles.dot} />
                                    </div>
                                    <span className={styles.progressText}>{estadoProgreso}</span>
                                </div>
                                <span className={styles.timerText}>{segundosTranscurridos}s</span>
                            </div>
                        </div>
                    )}

                    <div ref={messagesEndRef} />
                </div>

                <div className={styles.composerArea}>
                    <form className={styles.inputBar} onSubmit={handleEnviar}>
                        <Input
                            tipo="textarea"
                            inputRef={textareaRef}
                            rows={1}
                            placeholder={cuotaAgotada ? 'Límite diario alcanzado' : 'Escribe tu consulta para Carlos...'}
                            value={mensaje}
                            onChange={(e) => setMensaje(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' && !e.shiftKey) {
                                    e.preventDefault();
                                    handleEnviar(e);
                                }
                            }}
                            style={{
                                resize: 'none',
                                minHeight: '45px',
                                maxHeight: '115px',
                                height: '45px',
                                overflowY: 'hidden',
                                display: 'block'
                            }}
                            readOnly={cuotaAgotada}
                        />
                        <BotonIcon
                            type="submit"
                            iconName="send"
                            className="btn-primary"
                            tooltip={cuotaAgotada ? 'Límite diario alcanzado' : 'Enviar'}
                            readOnly={cuotaAgotada}
                            disabled={cuotaAgotada || !mensaje.trim() || escribiendo}
                        />
                    </form>

                    <div className={styles.quotaContainer}>
                        <div className={styles.quotaTrack}>
                            <div
                                className={styles.quotaFill}
                                style={{
                                    width: `${Math.min(100, Math.max(0, cuota.porcentaje || 0))}%`,
                                    backgroundColor: colorCuota
                                }}
                            />
                        </div>
                        <span
                            className={styles.quotaPercent}
                            style={{ color: colorCuota }}
                        >
                            {cuota.porcentaje}%
                        </span>
                    </div>
                </div>
            </div>

            <ModalGuiaChatbot
                isOpen={modalGuiaOpen}
                onClose={() => setModalGuiaOpen(false)}
                fechaInicioMemoria={fechaInicioMemoria}
            />
        </ModalLateral>
    );
};

export default Chatbot;
