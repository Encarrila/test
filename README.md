# 🎮 Juego de Control por Gestos de Mano

Un juego interactivo donde controlas un objeto en la pantalla usando los movimientos de tu mano detectados por la cámara web.

## 🌟 Características

- **Control por gestos**: Mueve tu mano frente a la cámara para controlar la pelota en el juego
- **Detección en tiempo real**: Utiliza MediaPipe Hands de Google para detección precisa de manos
- **Sistema de puntuación**: Gana puntos atrapando estrellas
- **Obstáculos**: Evita las bombas que se mueven por la pantalla
- **Niveles progresivos**: El juego se vuelve más desafiante a medida que acumulas puntos
- **Temporizador**: 60 segundos para conseguir la mayor puntuación posible
- **Interfaz moderna**: Diseño responsive y atractivo

## 🚀 Cómo Jugar

1. **Abre el archivo `index.html`** en tu navegador web moderno (Chrome, Firefox, Edge, Safari)
2. **Permite el acceso a la cámara** cuando el navegador lo solicite
3. **Presiona "Iniciar Juego"** para comenzar
4. **Mueve tu mano** frente a la cámara:
   - La pelota azul seguirá el movimiento de tu dedo índice
   - Mueve la mano hacia arriba, abajo, izquierda o derecha
5. **Atrapa las estrellas doradas** para ganar puntos (+10 puntos)
6. **Evita las bombas rojas** que se mueven por la pantalla (-5 puntos)
7. **Consigue la mayor puntuación** antes de que se acabe el tiempo

## 🎯 Objetivos del Juego

- ⭐ **Estrellas doradas**: Atrápalas para ganar 10 puntos
- 💣 **Bombas rojas**: Evítalas o perderás 5 puntos
- 📊 **Niveles**: Cada 50 puntos subes de nivel y el juego se vuelve más difícil
- ⏱️ **Tiempo**: Tienes 60 segundos para conseguir la mayor puntuación

## 🛠️ Tecnologías Utilizadas

- **HTML5 Canvas**: Para renderizar el juego
- **JavaScript**: Lógica del juego
- **MediaPipe Hands**: Detección de gestos de mano en tiempo real
- **CSS3**: Estilos y animaciones modernas

## 📋 Requisitos

- Navegador web moderno con soporte para:
  - WebRTC (acceso a cámara web)
  - Canvas API
  - ES6+ JavaScript
- Cámara web funcional
- Buena iluminación para mejor detección de la mano

## 💡 Consejos

1. **Iluminación**: Asegúrate de tener buena iluminación para que la cámara detecte mejor tu mano
2. **Distancia**: Mantén tu mano a unos 30-60 cm de la cámara
3. **Fondo**: Un fondo contrastante ayuda a la detección
4. **Posición**: Muestra tu mano completa a la cámara, con la palma hacia adelante
5. **Movimientos**: Haz movimientos suaves para mejor control

## 🎮 Controles

- **Movimiento**: Mueve tu mano frente a la cámara
- **Iniciar Juego**: Botón "Iniciar Juego"
- **Pausar**: Botón "Pausar" (disponible durante el juego)
- **Reiniciar**: Botón "Reiniciar" para volver a empezar

## 🔧 Solución de Problemas

### La cámara no funciona
- Verifica que tu navegador tenga permisos para acceder a la cámara
- Asegúrate de que ninguna otra aplicación esté usando la cámara
- Prueba con otro navegador

### No detecta mi mano
- Mejora la iluminación de la habitación
- Asegúrate de que tu mano esté completamente visible
- Intenta acercarte o alejarte de la cámara
- Muestra la palma de tu mano hacia la cámara

### El juego va lento
- Cierra otras pestañas del navegador
- Usa un navegador basado en Chromium (Chrome, Edge) para mejor rendimiento
- Verifica que tu computadora cumpla con los requisitos mínimos

## 📱 Compatibilidad

- ✅ Chrome/Chromium (recomendado)
- ✅ Firefox
- ✅ Edge
- ✅ Safari (macOS/iOS)
- ⚠️ Requiere HTTPS o localhost para acceso a cámara en producción

## 🚀 Despliegue

Para usar en un servidor web, simplemente sube los archivos:
- `index.html`
- `style.css`
- `game.js`

**Nota**: En producción, necesitarás servir el sitio a través de HTTPS para que el navegador permita el acceso a la cámara.

## 📝 Licencia

Este proyecto es de código abierto y está disponible para uso educativo y personal.

## 🤝 Contribuciones

¡Las contribuciones son bienvenidas! Siéntete libre de:
- Reportar bugs
- Sugerir nuevas características
- Mejorar el código
- Añadir más niveles o mecánicas de juego

## 🎨 Mejoras Futuras Posibles

- [ ] Más tipos de objetos coleccionables
- [ ] Power-ups especiales
- [ ] Tabla de clasificación
- [ ] Diferentes modos de juego
- [ ] Efectos de sonido y música
- [ ] Guardado de puntuaciones
- [ ] Multijugador
- [ ] Diferentes gestos de mano para acciones especiales

---

¡Diviértete jugando! 🎮✨
