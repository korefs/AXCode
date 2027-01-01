---
title: Política de Seguridad
description: Cómo informar de un fallo de seguridad en AXCode y cómo protegemos los Servicios.
updated: 2026-12-31
---

<h2 id="introduction">1. Qué cubre esta política</h2>

Esta política cubre las aplicaciones AXCode, la versión web en [app.axurion.co](https://app.axurion.co), Axurion Connect y este sitio. Tus ordenadores, repositorios, redes y proveedores están bajo tu control.

<h2 id="reporting">2. Cómo informar de un fallo</h2>

Escribe a [contato@axurion.co](mailto:contato@axurion.co) con “Seguridad” en el asunto. No abras una issue pública ni divulgues el problema antes de que tengamos un tiempo razonable para corregirlo.

Incluye, si puedes:

- qué ocurre y cuál es el impacto;
- la versión, la página o el componente afectado;
- los pasos para reproducirlo;
- registros o imágenes sin contraseñas, tokens ni datos de otras personas;
- cómo prefieres que te contactemos y si quieres reconocimiento público.

Responderemos lo antes posible, te mantendremos al tanto y acordaremos la divulgación después de la corrección. El plazo depende de la gravedad y de terceros. No prometemos una recompensa económica.

<h2 id="safe-harbor">3. Investigación de buena fe</h2>

Consideramos autorizada la investigación de buena fe que siga esta política y no emprenderemos acciones legales por infracciones accidentales en ese contexto. Para ello:

- prueba solo cuentas, datos y sistemas tuyos o con permiso;
- detente y avisa si encuentras datos de otras personas;
- accede a lo mínimo necesario para demostrar el fallo;
- no interrumpas el servicio ni cambies o borres datos;
- no uses ingeniería social, ataques físicos ni denegación de servicio;
- no pruebes servicios de terceros.

Esta política no autoriza a infringir la ley ni habla en nombre de terceros.

<h2 id="practices">4. Cómo protegemos los Servicios</h2>

- **Menos datos.** Las conversaciones y el código quedan en tu ordenador. El tráfico de Axurion Connect pasa por un túnel hasta él, y el servidor de conexión no almacena las sesiones.
- **Conexiones cifradas.** Los servicios de Axurion usan HTTPS.
- **Credenciales limitadas.** El acceso remoto usa credenciales de corta duración vinculadas al dispositivo. Puedes exigir la aprobación de cada dispositivo.
- **Descargas verificadas.** El instalador de línea de comandos comprueba el archivo del servidor con la suma SHA-256 publicada con la versión.
- **Acceso restringido.** Solo quienes lo necesitan operan la infraestructura de producción.

Ningún sistema es totalmente seguro.

<h2 id="responsibilities">5. Qué depende de ti</h2>

- Mantén actualizados AXCode, tu sistema y tus agentes.
- Protege tus dispositivos y usa la verificación en dos pasos en tus cuentas.
- Da a los agentes solo los permisos necesarios y revisa lo que hacen.
- Elimina los dispositivos perdidos y cambia las credenciales expuestas.
- No envíes contraseñas, claves ni tokens en los informes.

<h2 id="contact">6. Contacto</h2>

Fallos de seguridad, privacidad y asuntos legales: [contato@axurion.co](mailto:contato@axurion.co).
