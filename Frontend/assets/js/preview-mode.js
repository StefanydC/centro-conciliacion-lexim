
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
          descripcion: 'Revisar documentación del caso de conciliación',
          estado: 'pendiente',
          createdAt: new Date().toISOString()
        },
        {
          descripcion: 'Preparar acta de audiencia',
          estado: 'en_proceso',
          createdAt: new Date().toISOString()
        },
        {
          descripcion: 'Verificar documentos recibidos',
          estado: 'revision',
          documento_admin: 'documento.pdf',
          createdAt: new Date().toISOString()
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
      data: [],
      unreadCount: 0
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
