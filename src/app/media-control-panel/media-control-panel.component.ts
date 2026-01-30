import { Component, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'app-media-control-panel',
    standalone: true,
    imports: [CommonModule],
    templateUrl: './media-control-panel.component.html',
    styleUrls: ['./media-control-panel.component.css']
})
export class MediaControlPanelComponent {
    // ============================================
    // 2. FUENTE DE LA VERDAD (Writable Signals)
    // ============================================

    /**
     * Signal que controla el volumen del reproductor
     * Rango: 0-100
     */
    volumen = signal<number>(50);

    /**
     * Signal que controla el estado de reproducción
     * true = reproduciendo, false = pausado
     */
    isPlaying = signal<boolean>(false);

    /**
     * Signal que controla el tiempo actual en segundos
     */
    tiempoActual = signal<number>(0);

    /**
     * Signal auxiliar para guardar el volumen antes del mute
     * Permite restaurar el volumen original al desmutear
     */
    volumenAntesDeMute = signal<number>(50);

    /**
     * Signal que indica si el audio está muteado
     */
    isMuted = signal<boolean>(false);

    // Duración total de la pista (simulada)
    duracionTotal = signal<number>(240); // 4 minutos

    // ============================================
    // 3. ESTADO DERIVADO (Computed Signals)
    // ============================================

    /**
     * Computed signal que transforma los segundos a formato MM:SS
     * Se recalcula automáticamente cuando tiempoActual cambia
     */
    displayTime = computed(() => {
        const segundos = this.tiempoActual();
        const minutos = Math.floor(segundos / 60);
        const segs = segundos % 60;
        return `${minutos.toString().padStart(2, '0')}:${segs.toString().padStart(2, '0')}`;
    });

    /**
     * Computed signal que transforma la duración total a formato MM:SS
     */
    displayDuration = computed(() => {
        const segundos = this.duracionTotal();
        const minutos = Math.floor(segundos / 60);
        const segs = segundos % 60;
        return `${minutos.toString().padStart(2, '0')}:${segs.toString().padStart(2, '0')}`;
    });

    /**
     * Computed signal que determina qué icono de volumen mostrar
     * Rangos:
     * - 0: mute (🔇)
     * - 1-30: bajo (🔈)
     * - 31-70: medio (🔉)
     * - 71-100: alto (🔊)
     * 
     * La lógica está aquí, no en el template, siguiendo principios SOLID
     */
    volumenIcon = computed(() => {
        const vol = this.volumen();

        if (vol === 0 || this.isMuted()) {
            return '🔇';
        } else if (vol <= 30) {
            return '🔈';
        } else if (vol <= 70) {
            return '🔉';
        } else {
            return '🔊';
        }
    });

    /**
     * Computed signal que calcula el porcentaje de progreso de la canción
     */
    progresoCancion = computed(() => {
        const actual = this.tiempoActual();
        const total = this.duracionTotal();
        return total > 0 ? (actual / total) * 100 : 0;
    });

    /**
     * Computed signal que devuelve el icono de play/pause
     */
    playPauseIcon = computed(() => {
        return this.isPlaying() ? '⏸️' : '▶️';
    });

    // ============================================
    // 4. GESTIÓN DE EFECTOS SECUNDARIOS (Effects)
    // ============================================

    /**
     * Effect que guarda el volumen en localStorage cada vez que cambia
     * 
     * JUSTIFICACIÓN DE USO DE EFFECT:
     * Se usa effect() aquí porque estamos sincronizando con una API externa
     * (localStorage), que está fuera del sistema de reactividad de Angular.
     * No podemos usar un computed() porque no estamos derivando un valor,
     * sino ejecutando un efecto secundario (escritura en localStorage).
     * Tampoco podemos usar una función normal porque no se ejecutaría
     * automáticamente cuando el signal cambie.
     */
    private volumenEffect = effect(() => {
        const volumenActual = this.volumen();
        localStorage.setItem('media-player-volume', volumenActual.toString());
        console.log(`💾 Volumen guardado en localStorage: ${volumenActual}`);
    });

    /**
     * Effect que guarda el estado de reproducción
     * 
     * JUSTIFICACIÓN: Similar al anterior, sincronizamos con localStorage
     * que es una API del navegador externa al ciclo de vida de Angular.
     */
    private playStateEffect = effect(() => {
        const estadoReproduccion = this.isPlaying();
        console.log(`🎵 Estado de reproducción: ${estadoReproduccion ? 'Playing' : 'Paused'}`);
    });

    // Simulador de avance de tiempo
    private intervaloTiempo: any;

    constructor() {
        // Recuperar volumen guardado del localStorage al iniciar
        const volumenGuardado = localStorage.getItem('media-player-volume');
        if (volumenGuardado) {
            this.volumen.set(parseInt(volumenGuardado));
        }
    }

    // ============================================
    // MÉTODOS DE CONTROL
    // ============================================

    /**
     * Alterna entre reproducir y pausar
     */
    togglePlayPause(): void {
        this.isPlaying.update(valor => !valor);

        if (this.isPlaying()) {
            this.iniciarSimulacion();
        } else {
            this.detenerSimulacion();
        }
    }

    /**
     * Reinicia la reproducción desde el inicio
     */
    reiniciar(): void {
        this.tiempoActual.set(0);
        this.isPlaying.set(false);
        this.detenerSimulacion();
    }

    /**
     * Ajusta el volumen
     * @param evento Evento del input range
     */
    ajustarVolumen(evento: Event): void {
        const nuevoVolumen = parseInt((evento.target as HTMLInputElement).value);
        this.volumen.set(nuevoVolumen);

        // Si ajusta el volumen manualmente y estaba muteado, desmutear
        if (this.isMuted() && nuevoVolumen > 0) {
            this.isMuted.set(false);
        }
    }

    /**
     * 5. DESAFÍO DE INGENIERÍA: Lógica de Mute/Unmute
     * 
     * Implementación que guarda y restaura el volumen usando signals.
     * Cuando se mutea, se guarda el volumen actual y se pone en 0.
     * Cuando se desmutea, se restaura el volumen guardado.
     */
    toggleMute(): void {
        if (this.isMuted()) {
            // Desmutear: restaurar volumen anterior
            const volumenRestaurado = this.volumenAntesDeMute();
            this.volumen.set(volumenRestaurado);
            this.isMuted.set(false);
        } else {
            // Mutear: guardar volumen actual y poner en 0
            this.volumenAntesDeMute.set(this.volumen());
            this.volumen.set(0);
            this.isMuted.set(true);
        }
    }

    /**
     * Ajusta el tiempo de reproducción desde la barra de progreso
     */
    ajustarTiempo(evento: Event): void {
        const nuevoTiempo = parseInt((evento.target as HTMLInputElement).value);
        this.tiempoActual.set(nuevoTiempo);
    }

    /**
     * Incrementa el volumen en 10 unidades
     */
    subirVolumen(): void {
        this.volumen.update(vol => Math.min(vol + 10, 100));
        if (this.isMuted()) {
            this.isMuted.set(false);
        }
    }

    /**
     * Decrementa el volumen en 10 unidades
     */
    bajarVolumen(): void {
        this.volumen.update(vol => Math.max(vol - 10, 0));
    }

    // ============================================
    // SIMULACIÓN DE REPRODUCCIÓN
    // ============================================

    /**
     * Inicia la simulación del avance del tiempo
     */
    private iniciarSimulacion(): void {
        this.intervaloTiempo = setInterval(() => {
            this.tiempoActual.update(tiempo => {
                const nuevoTiempo = tiempo + 1;

                // Si llega al final, detener
                if (nuevoTiempo >= this.duracionTotal()) {
                    this.detenerSimulacion();
                    this.isPlaying.set(false);
                    return this.duracionTotal();
                }

                return nuevoTiempo;
            });
        }, 1000);
    }

    /**
     * Detiene la simulación del avance del tiempo
     */
    private detenerSimulacion(): void {
        if (this.intervaloTiempo) {
            clearInterval(this.intervaloTiempo);
        }
    }

    ngOnDestroy(): void {
        this.detenerSimulacion();
    }
}