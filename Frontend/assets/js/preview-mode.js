
(() => {
  const params = new URLSearchParams(window.location.search);

  // Solo funciona en una vista previa local solicitada expresamente.
  const isLocal = ['localhost', '127.0.0.1'].includes(
    window.location.hostname
  );

  if (!isLocal || params.get('preview') !== '1') return;

  window.LEXIM_PREVIEW = true;

  // Usuario ficticio: no utiliza credenciales reales.
  localStorage.setItem('usuario', JSON.stringify({
    nombre: 'Stefany',
    apellido: 'Vista previa',
    correo: 'preview@lexim.local'
  }));

  // Permite alternar el perfil desde la URL sin credenciales reales.
  const perfilPreview = params.get('role') === 'judicante'
    ? 'judicante'
    : 'administrador';

  localStorage.setItem('tipo_usuario', perfilPreview);

  // Datos ficticios para visualizar el dashboard.
  const hoy = new Date();
  const fecha = (dias) => {
    const d = new Date(hoy);
    d.setDate(d.getDate() + dias);
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0')
    ].join('-');
  };

  const respuestas = {
    '/api/conciliacion?estado=pendiente&limit=200': {
      total: 4,
      data: []
    },

    '/api/finanzas/grafica': {
      porMes: [{
        mes: `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`,
        ingresos: 8500000,
        egresos: 3250000
      }]
    },

    '/api/tasks/': {
      data: [
        {
          descripcion: 'Revisar la documentación recibida y verificar que los datos de las partes coincidan con la solicitud de conciliación.',
          estado: 'pendiente',
          createdAt: new Date().toISOString()
        },
        {
          descripcion: 'Preparar el acta de audiencia y organizar los anexos que deben quedar incorporados al expediente.',
          estado: 'en_proceso',
          createdAt: new Date(Date.now() - 3600000).toISOString()
        },
        {
          descripcion: 'Verificar los documentos recibidos y confirmar que cumplen con los requisitos antes de aprobar su incorporación.',
          estado: 'revision',
          documento_admin: 'documento.pdf',
          createdAt: new Date(Date.now() - 7200000).toISOString()
        },
        {
          descripcion: 'Actualizar la información de contacto de las partes dentro del expediente correspondiente.',
          estado: 'pendiente',
          createdAt: new Date(Date.now() - 10800000).toISOString()
        },
        {
          descripcion: 'Organizar los soportes documentales y dejar constancia de los archivos que fueron recibidos para el trámite.',
          estado: 'en_proceso',
          createdAt: new Date(Date.now() - 14400000).toISOString()
        },
        {
          descripcion: 'Revisar las observaciones realizadas al documento y remitir la versión corregida para una nueva validación.',
          estado: 'revision',
          documento_judicante: 'correccion.pdf',
          createdAt: new Date(Date.now() - 18000000).toISOString()
        },
        {
          descripcion: 'Confirmar con el responsable del caso la información necesaria para continuar con el proceso.',
          estado: 'pendiente',
          createdAt: new Date(Date.now() - 21600000).toISOString()
        }
      ]
    },

    '/api/agenda/': {
      data: [
        {
          titulo: 'Audiencia de conciliación',
          fecha: fecha(1),
          hora: '09:00',
          tipo: 'audiencia',
          lugar: 'Centro de Conciliación'
        },
        {
          titulo: 'Reunión de seguimiento',
          fecha: fecha(3),
          hora: '14:30',
          tipo: 'reunion',
          lugar: 'Oficina LEXIM'
        }
      ]
    },

    '/api/notifications?limit=3': {
      data: [
        {
          titulo: 'Hay documentos pendientes de revisión',
          tipo: 'documento_en_revision'
        },
        {
          titulo: 'Se ha asignado una nueva tarea',
          tipo: 'asignacion_tarea'
        }
      ]
    },

    '/api/notifications?limit=20': {
      data: [
        { titulo: 'Hay documentos pendientes de revisión en un expediente asignado.', tipo: 'documento_en_revision' },
        { titulo: 'Se ha asignado una nueva tarea para preparar la documentación de una audiencia.', tipo: 'asignacion_tarea' },
        { titulo: 'Un documento fue rechazado y requiere correcciones antes de continuar.', tipo: 'documento_rechazado' },
        { titulo: 'La tarea de revisión documental fue recibida por el equipo.', tipo: 'tarea_recibida' },
        { titulo: 'Un documento fue aprobado y quedó incorporado al expediente.', tipo: 'documento_aceptado' }
      ],
      unreadCount: 3
    }
  };

  const originalFetch = window.fetch.bind(window);

  window.fetch = async (resource, options = {}) => {
    const url = typeof resource === 'string'
      ? resource
      : resource.url;

    const method = (options.method || 'GET').toUpperCase();

    // No permite operaciones que puedan modificar información.
    if (method !== 'GET') {
      console.info('[LEXIM vista previa] Operación bloqueada:', method, url);
      return new Response(
        JSON.stringify({ message: 'Operación deshabilitada en vista previa.' }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' }
        }
      );
    }

    // No permite que el frontend contacte servicios externos.
    if (!url.startsWith('/api/')) {
      console.info('[LEXIM vista previa] Solicitud bloqueada:', url);
      return new Response('{}', {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const respuesta = respuestas[url];

    if (respuesta) {
      return new Response(JSON.stringify(respuesta), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    console.info('[LEXIM vista previa] Sin datos simulados:', url);

    return new Response(
      JSON.stringify({ message: 'Sin datos de demostración.' }),
      {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      }
    );
  };

  // Evita enviar solicitudes de cierre de sesión al backend.
  if (navigator.sendBeacon) {
    navigator.sendBeacon = () => true;
  }

  console.info('LEXIM: modo de vista previa local activado.');
})();
