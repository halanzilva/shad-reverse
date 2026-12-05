# Back-office para agencias de creadores: diseño del producto

> Documento de trabajo. Parte del informe `reports/Mercado SaaS para creadores OnlyFans.md` y de la experiencia con BlitzHub y con agencias de influencers. Nombre provisional: **AgencyOS**.

## 1. Qué es y qué no es

**Qué es:** el sistema de gestión interna de una agencia que lleva talentos en OnlyFans, Fansly y Fanvue. Gestiona contratos, liquidaciones al talento, nómina de chatters, atribución de tráfico, finanzas y control de accesos.

**Qué no es:** no es otro CRM de chat como Infloww, OnlyMonster o Supercreator. No envía mensajes, no usa IA para chatear y no guarda contraseñas ni cookies de OnlyFans. Funciona **junto al CRM de chat que la agencia ya usa**.

**Por qué este enfoque:**
- El CRM de chat ya se vende como un producto barato y sin diferencias. Infloww domina, y Supercreator y FansCRM regalan versiones gratuitas.
- Los problemas mejor documentados de las agencias no están en el chat. Son operativos: nóminas en Excel, disputas de comisiones, falta de atribución por chatter y por fuente de tráfico, y desconfianza entre el talento y la agencia.
- Al no tocar la sesión de OnlyFans, el producto **queda fuera de la zona prohibida** por los ToS (automatización, chatbots y, desde noviembre de 2026, herramientas que recopilan datos). Si OnlyFans persigue a los CRMs de chat, este producto sigue funcionando.

## 2. Qué aprovechamos de BlitzHub y qué es nuevo

| Se reutiliza de BlitzHub / agencias de influencers | Hay que construirlo nuevo |
|---|---|
| Ficha y lista de talentos | Liquidaciones mensuales con reparto porcentual (no por campañas) |
| Contratos, documentos y firma | Nómina de chatters: turnos, comisiones y conciliación |
| Pagos al talento | Importación y conciliación de ingresos de cada plataforma |
| Multi-tenant (una agencia = un tenant) y roles | Atribución de ingresos por enlace y fuente de tráfico |
| Marca blanca: theme engine con `appPreset` y `tenantBrand` | Registro de accesos y cumplimiento (aviso de IA, datos de fans) |
| Dashboards y reportes | Multimoneda y pagos a chatters fuera del país |

**Diferencia clave de modelo:** en influencers, el dinero entra por **campañas pagadas por marcas**. En OnlyFans entra como **ingresos recurrentes de fans**, que se reparten por porcentaje cada mes. Lo central del sistema deja de ser la campaña y pasa a ser **el periodo de liquidación**.

**Recomendación:** lanzarlo como **marca, dominio y, si se puede, sociedad separados de BlitzHub**. El sector adulto contamina el riesgo con procesadores de pago (Stripe y Paddle excluyen contenido adulto), con bancos y con la reputación ante marcas. El código puede ser común (mismo monorepo y un `appPreset` nuevo en el theme engine). La marca y la facturación, no.

## 3. Usuarios y permisos

| Rol | Qué ve y qué hace |
|---|---|
| **Dueño de la agencia** | Todo: P&L, contratos, nóminas, márgenes |
| **Manager de cuentas** | Sus talentos: ingresos, tráfico, equipo asignado; no ve márgenes globales |
| **Jefe de chatters** | Turnos, asignaciones, ventas declaradas y conciliación; nunca ve contratos |
| **Chatter** | Su horario, sus ventas y su comisión estimada (vista móvil) |
| **Talento (creadora)** | **Portal de solo lectura**: sus ingresos, su liquidación, quién tiene acceso a su cuenta y documentos |
| **Contador externo** | Exportaciones contables, sin datos operativos |

El **portal del talento** es el diferenciador comercial. La agencia puede venderlo como "somos transparentes" frente a la mala fama del sector; la BBC documentó comisiones de hasta el 70 % y cuentas secuestradas.

## 4. Módulos

### 4.1 Talentos y contratos *(viene de BlitzHub)*
- Ficha del talento: datos legales, KYC y verificación de mayoría de edad (subida de documentos, no datos de fans), plataformas y cuentas.
- **Contrato con reglas que el sistema puede calcular**:
  - reparto: % de la agencia sobre neto (después del 20 % de OnlyFans), con tramos opcionales (p. ej. 30 % hasta $10k y 25 % por encima);
  - quién paga a los chatters (la agencia o se descuenta del talento), gastos de anuncios y producción;
  - mínimos, duración, preaviso y cláusula de salida, incluida la **devolución de accesos**.
- Versionado: un cambio de contrato se aplica desde un periodo concreto; los periodos cerrados no se recalculan.

### 4.2 Ingresos: importación y conciliación
Es la parte más difícil, porque OnlyFans no tiene API. Fuentes, de más a menos segura:

1. **Fanvue: API oficial** (OAuth 2.0 y webhooks de compra, propina y suscripción). Automático y autorizado.
2. **Archivos exportados**: estados de ganancias de OnlyFans y Fansly, y reportes de los CRMs de chat (Infloww y otros). Se suben en CSV/XLSX o captura → **parser por formato** con plantillas. *Pendiente de verificar: qué exportaciones ofrece hoy cada plataforma y cada CRM, y con qué detalle (por tipo, por día, por fan).*
3. **Entrada manual** del total del periodo, con adjunto de evidencia, para lo que no se puede importar.

Cada registro de ingreso queda normalizado:
`plataforma · cuenta · fecha · tipo (suscripción, renovación, PPV, propina, mensaje, referido) · bruto · comisión de plataforma · neto · moneda · fuente del dato · id de fan hasheado (opcional)`

**Regla de privacidad:** nunca se guarda el nombre ni el usuario del fan. Si el archivo trae un identificador, se guarda **solo su hash** para contar ballenas y recurrencia. Es una respuesta directa a las reclamaciones de privacidad que siguen vivas contra agencias en la demanda colectiva (datos de fans compartidos con chatters).

### 4.3 Equipo y nómina de chatters
- **Turnos**: calendario por talento (cobertura 24/7, típicamente 2–3 chatters por cuenta), zonas horarias (Filipinas, LatAm, Europa del Este) y traspaso entre turnos con nota.
- **Ventas por turno**: el chatter declara sus ventas al cerrar el turno, o se importan del reporte del CRM de chat si lo da por chatter.
- **Conciliación automática**: suma de ventas declaradas por turno contra ingresos reales de la plataforma en esa franja horaria.
  - Alerta si lo declarado supera lo real (el caso típico: declara $1.200 y generó $800).
  - Alerta si dos chatters declaran la misma venta, o si hay ventas fuera de su turno.
- **Reglas de comisión configurables**: pago por hora, más un porcentaje de las ventas verificadas, con tramos, bonos y penalizaciones.
- **Cierre de nómina**: resumen por chatter → exportación para pagos masivos (CSV de Wise, Payoneer o transferencia; *integración por API en una fase posterior*), en la moneda de cada chatter.
- **Rendimiento**: ingresos por hora, ticket medio, conversión de PPV (si el dato existe), ranking. Es el "dashboard de chatter" que la analítica nativa no da.

### 4.4 Liquidación mensual al talento *(el corazón del producto)*
Flujo de cierre de mes:

```
1. Importar ingresos del periodo (todas las plataformas)
2. Conciliar contra lo declarado por chatters → resolver alertas
3. Cargar gastos (anuncios, producción, shoutouts, herramientas)
4. El motor aplica el contrato:
   bruto → − comisión plataforma → neto
        → − % agencia (con tramos)
        → − chatters / gastos (si el contrato los descuenta)
        = pago al talento
5. Revisión del manager → aprobación del dueño
6. Se publica en el portal del talento (PDF + detalle) → el talento confirma o abre una disputa
7. Se cierra el periodo (inmutable) → exportación contable
```

Las disputas quedan registradas con hilo y adjuntos, igual que los comentarios en BlitzHub.

### 4.5 Atribución de tráfico
- **Registro de enlaces**: cada enlace de seguimiento de OnlyFans (o de otra plataforma) se asocia a una **fuente** (Reddit, X, Instagram, TikTok, Telegram, anuncio, shoutout) y a una **cuenta promotora** concreta (p. ej. la cuenta de Reddit nº 7).
- **Enlace intermedio propio opcional** (`go.dominio-agencia.com/xyz`, con marca blanca): cuenta clics antes de redirigir. Ojo con dominios marcados como adultos en Instagram: es el mismo riesgo que tumbó a un servicio de link-in-bio adulto.
- **Datos**: clics y suscripciones de los enlaces importados de OnlyFans, más los ingresos que el archivo permita asociar a cada enlace. Si la plataforma solo da clics y suscripciones, se estima el ingreso con el LTV medio de las suscripciones de esa fuente y se marca como **estimado**.
- **Costes por fuente** (anuncios, shoutouts pagados, modelos de promoción) → **ROI por fuente y por cuenta promotora**.
- **Salud de cuentas promotoras**: historial de baneos y shadowbans por red, para saber qué fuentes se están perdiendo.

### 4.6 Finanzas de la agencia
- P&L por talento y consolidado: ingresos de la agencia − chatters − gastos − herramientas.
- Multimoneda con tipo de cambio guardado al cierre de cada periodo.
- Flujo de caja: las plataformas pagan con calendarios distintos, así que se proyecta cuándo entra cada cobro.
- Exportaciones para contabilidad: CSV genérico, y más adelante QuickBooks y Xero.

### 4.7 Accesos y cumplimiento
- **Registro de accesos** (no un gestor de contraseñas): quién tiene acceso a qué cuenta, por qué vía (CRM de chat, navegador anti-detección, acceso directo), desde cuándo y quién lo autorizó. Para guardar las contraseñas se recomienda 1Password o Bitwarden; no las guardamos nosotros.
- **Lista de revocación al dar de baja** a un chatter o a un talento: qué accesos hay que cortar y confirmación de cada uno. El talento lo ve en su portal.
- **Registro de auditoría** de todas las acciones sensibles (ver liquidación, cambiar contrato, exportar).
- **Checklist por cuenta**: etiquetado de contenido IA, política de aviso sobre chatters, documentos de consentimiento de colaboradores en contenido. *Revisar con abogado qué aplica según el país (2257 en EE. UU., Online Safety Act en Reino Unido, RGPD).*

## 5. Arquitectura técnica (resumen)

- **Multi-tenant** como BlitzHub: una agencia es un tenant; el talento es un usuario invitado con acceso solo a sus datos.
- **Capa de conectores** con una interfaz común `IngestSource` → `EarningRecord[]`:
  - `fanvue-api` (OAuth y webhooks);
  - `file-import` con parsers versionados por formato (OnlyFans, Fansly, cada CRM);
  - `manual`.
  Esto deja la puerta abierta a conectores nuevos sin tocar el núcleo.
- **Motor de reglas** para contratos y comisiones: reglas declarativas versionadas (JSON) y cálculo determinista y reproducible. Un periodo cerrado guarda el resultado y la versión de reglas usada.
- **Periodos inmutables** con estados: abierto → en revisión → aprobado → publicado → cerrado.
- **Privacidad por diseño**: hash de ids de fans con sal por tenant, cifrado de documentos KYC y retención configurable.
- **Front**: el theme engine de shad-reverse con un `appPreset` nuevo (p. ej. `agencyos.default`) y `tenantBrand` para la marca blanca del portal del talento.

**Modelo de datos principal:**
`Agency · User(rol) · Talent · Contract(versiones, reglas) · PlatformAccount · Period · EarningRecord · ImportBatch · Chatter · Shift · SalesClaim · ReconciliationFlag · CommissionRule · PayrollRun · Payout · TrackingLink · TrafficSource · PromoAccount · Expense · Settlement · Dispute · AccessGrant · AuditEvent`

## 6. Precio

- **Por talento activo al mes**, sin comisión sobre ingresos. Es un argumento de venta contra los competidores que cobran un porcentaje de lo que vende la IA.
  - Starter: hasta 5 talentos, **$49/mes**
  - Growth: hasta 20 talentos, **$149/mes**
  - Scale: hasta 60 talentos, **$399/mes**, más multimarca y API
  - A partir de ahí, unos $8–12 por talento adicional.
- El portal del talento va incluido en todos los planes, porque es el gancho.
- **Cobro:** confirmar antes con Stripe o Paddle si aceptan un SaaS B2B de back-office que no aloja ni vende contenido adulto. Si no, buscar un procesador para alto riesgo. Esto hay que resolverlo **antes** de lanzar.

## 7. Hoja de ruta

| Fase | Duración aprox. | Contenido |
|---|---|---|
| **0. Validación** | 2–3 semanas | 10–20 entrevistas con agencias (de la red de clientes de influencers). **MVP concierge**: tomar sus Excel y entregarles a mano el cierre de mes y la nómina de chatters. Medir si pagan. |
| **1. MVP** | 8–10 semanas | Talentos y contratos, importación de archivos de OnlyFans y Fansly, liquidación mensual, portal del talento, turnos y nómina de chatters con conciliación básica. |
| **2. Crecimiento** | +6–8 semanas | Atribución de tráfico y ROI, P&L y multimoneda, exportación contable, conector oficial de Fanvue. |
| **3. Diferenciación** | +8 semanas | Registro de accesos y revocaciones, cumplimiento, integraciones de pago masivo (Wise/Payoneer), app en la App Store de Fanvue. |

## 8. Riesgos y cómo se mitigan

| Riesgo | Mitigación |
|---|---|
| Sin API de OnlyFans, el dato depende de exportaciones manuales | Importación muy cómoda (arrastrar archivo, parsers tolerantes) más conciliación; el valor está en el cálculo, no en extraer datos |
| Los CRMs de chat (Infloww y otros) añaden nómina y liquidaciones | Ser neutrales respecto al CRM y multiplataforma, y ofrecer el portal del talento, que a un CRM de chat no le interesa construir |
| Procesadores de pago y bancos | Marca y sociedad separadas de BlitzHub; confirmar el procesador antes de lanzar |
| Responsabilidad legal por datos de fans | No guardar identidades de fans (solo hash); acuerdo de tratamiento de datos (DPA) con cada agencia |
| Agencias abusivas usan la herramienta para controlar talentos | El portal del talento y el registro de accesos favorecen al talento; condiciones de uso que permitan cortar el servicio a agencias abusivas |
| Mercado pequeño y fragmentado | Precio fijo bajo, adquisición por la red existente y por contenido (plantillas de contrato, calculadoras de nómina) |

## 9. Preguntas abiertas para validar con agencias

1. ¿Cómo hacen hoy el cierre de mes y la nómina, y cuántas horas les cuesta?
2. ¿Qué CRM de chat usan y qué exportaciones les da (por chatter, por fan, por enlace)?
3. ¿Les ha costado talentos la falta de transparencia? ¿Usarían un portal del talento?
4. ¿Cuánto pagarían por talento, y prefieren precio fijo o porcentaje?
5. ¿Cómo pagan a los chatters (Wise, Payoneer, cripto) y en qué países?
