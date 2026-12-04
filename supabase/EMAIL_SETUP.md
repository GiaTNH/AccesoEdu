# Configuración de correos de AccesoEdu

Las invitaciones y los restablecimientos de contraseña los envía Supabase Auth. Los archivos HTML de esta carpeta son las plantillas fuente; para un proyecto alojado, copia su contenido en el Dashboard de Supabase.

## Instalar las plantillas

En el Dashboard, abre **Authentication → Email Templates**:

1. En **Invite user**, usa el asunto `Te invitaron a AccesoEdu` y pega `templates/invite.html` como contenido.
2. En **Reset password**, usa el asunto `Restablece tu contraseña de AccesoEdu` y pega `templates/recovery.html` como contenido.
3. Guarda los cambios y envía una invitación de prueba a una dirección que controles.

Ambas plantillas usan `{{ .ConfirmationURL }}`, que conserva el enlace seguro de Supabase y la URL de redirección configurada por la aplicación.

El encabezado muestra `public/logo_correo.png` centrado, mediante `{{ .SiteURL }}/logo_correo.png`. Configura **Site URL** en Supabase con el dominio público de la aplicación y verifica que esa imagen se despliegue y pueda abrirse públicamente por HTTPS; los clientes de correo no pueden cargar rutas locales ni relativas.

## Mejorar la entrega y reducir el spam

El diseño del mensaje no garantiza que llegue a la bandeja de entrada. Para producción:

1. Configura un proveedor SMTP transaccional en **Authentication → SMTP Settings**. No uses el SMTP de prueba de Supabase para usuarios reales.
2. Verifica un dominio que controles con el proveedor y usa un remitente de ese dominio, por ejemplo `no-reply@auth.tudominio.com`.
3. Publica los registros SPF, DKIM y DMARC que indique el proveedor. No inventes sus valores; deben coincidir exactamente con su panel.
4. Mantén el remitente y el dominio autenticado alineados, y separa los correos de autenticación de los promocionales.
5. Prueba con Gmail y Outlook y revisa SPF, DKIM y DMARC en los encabezados del mensaje recibido.

La reputación del dominio, la autenticación DNS, el proveedor y el comportamiento de envío influyen en el filtrado. Ninguna plantilla puede garantizar por sí sola que un mensaje nunca llegue a spam. No agregues credenciales ni datos sensibles al contenido del correo.
