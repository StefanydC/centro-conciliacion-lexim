// ARCHIVO: backend/task-service/src/controllers/tarea.controller.js
const Tarea = require("../models/tarea.model");
const { ApiError } = require("../utils/apiError");

/**
 * GET /tasks2
 * Lista tareas con filtros opcionales:
 * ?estado=pendiente|en_progreso|completada
 * ?prioridad=baja|media|alta
 * ?asignadoA=userId
 * Admin ve todas; judicante ve las propias (creadas o asignadas).
 */
const listar = async (req, res, next) => {
  try {
    const { estado, prioridad, asignadoA, limit = 100, skip = 0 } = req.query;
    const esAdmin = req.user?.tipo_usuario === "administrador" || req.user?.rol === "admin";

    const filtro = {};

    if (!esAdmin) {
      filtro.$or = [
        { creadoPor: req.user.sub },
        { asignadoA: req.user.sub }
      ];
    } else if (asignadoA) {
      filtro.asignadoA = asignadoA;
    }

    if (estado)    filtro.estado    = estado;
    if (prioridad) filtro.prioridad = prioridad;

    const [tareas, total] = await Promise.all([
      Tarea.find(filtro).sort({ createdAt: -1 }).limit(Number(limit)).skip(Number(skip)),
      Tarea.countDocuments(filtro)
    ]);

    return res.status(200).json({
      mensaje: "Tareas obtenidas correctamente",
      data: tareas,
      total
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /tasks2/:id
 */
const obtenerPorId = async (req, res, next) => {
  try {
    const tarea = await Tarea.findById(req.params.id);
    if (!tarea) throw new ApiError("Tarea no encontrada", 404);

    const esAdmin = req.user?.tipo_usuario === "administrador" || req.user?.rol === "admin";
    const esPropietario = tarea.creadoPor === req.user.sub || tarea.asignadoA === req.user.sub;
    if (!esAdmin && !esPropietario) {
      throw new ApiError("No tienes permiso para ver esta tarea", 403);
    }

    return res.status(200).json({
      mensaje: "Tarea obtenida correctamente",
      data: tarea
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /tasks2
 */
const crear = async (req, res, next) => {
  try {
    const { titulo, descripcion, estado, prioridad, asignadoA, fechaVencimiento } = req.body;
    const tarea = await Tarea.create({
      titulo,
      descripcion,
      estado,
      prioridad,
      asignadoA,
      fechaVencimiento: fechaVencimiento ? new Date(fechaVencimiento) : undefined,
      creadoPor: req.user.sub
    });

    return res.status(201).json({
      mensaje: "Tarea creada correctamente",
      data: tarea
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /tasks2/:id
 * El creador o el asignado pueden actualizar. El admin siempre puede.
 */
const actualizar = async (req, res, next) => {
  try {
    const tarea = await Tarea.findById(req.params.id);
    if (!tarea) throw new ApiError("Tarea no encontrada", 404);

    const esAdmin = req.user?.tipo_usuario === "administrador" || req.user?.rol === "admin";
    const esPropietario = tarea.creadoPor === req.user.sub || tarea.asignadoA === req.user.sub;
    if (!esAdmin && !esPropietario) {
      throw new ApiError("No tienes permiso para modificar esta tarea", 403);
    }
    // ═══════════════════════════════════════════════════════════════════════
    // NUEVA LÓGICA: DETECTAR SI LO QUE LLEGA ES UN DOCUMENTO ADJUNTO
    // ═══════════════════════════════════════════════════════════════════════
    if (req.body.documento_id && req.body.tipo) {
      const { documento_id, tipo, nombre, mimeType } = req.body;

      // Calculamos la ronda actual basándonos en el historial de observaciones de rechazo o documentos existentes
        const numRechazos = Array.isArray(tarea.observaciones_rechazo) ? tarea.observaciones_rechazo.length : 0;
        const numeroRonda = numRechazos + 1;
      
      const nuevoDocumento = { documento_id, nombre, mimeType, fecha: new Date(), ronda: numeroRonda };
      
      // Mapeamos si va para la lista del admin o del judicante
      const campoUpdate = tipo === 'admin' ? 'documento_admin' : 'documento_judicante';

      // Usamos $push para añadirlo al arreglo existente en MongoDB sin borrar los anteriores
      const actualizadaConDoc = await Tarea.findByIdAndUpdate(
        req.params.id,
        { $push: { [campoUpdate]: nuevoDocumento } },
        { new: true }
      );

      return res.status(200).json({
        mensaje: "Documento asociado correctamente",
        data: actualizadaConDoc
      });
    }

    // ═══════════════════════════════════════════════════════════════════════
    // LÓGICA ORIGINAL: ACTUALIZACIÓN NORMAL DE TEXTOS DE LA TAREA Y RECHAZO
    // ═══════════════════════════════════════════════════════════════════════
    
    const camposPermitidos = ["titulo", "descripcion", "estado", "prioridad", "asignadoA", "fechaVencimiento"];
    const actualizacion = {};
    for (const campo of camposPermitidos) {
      if (req.body[campo] !== undefined) actualizacion[campo] = req.body[campo];
    }
    // Objeto de operaciones para Mongoose
    const updateOps = { $set: actualizacion };
    // Si se envía un motivo de rechazo, lo acumulamos en motivo_rechazo y en el arreglo observaciones_rechazo
    if (req.body.motivo_rechazo && req.body.motivo_rechazo.trim() !== "") {
      const nuevoMotivo = req.body.motivo_rechazo.trim();
      const fechaFormateada = new Date().toLocaleString("es-CO");
      const prefijoActor = (req.user?.tipo_usuario === "administrador" || req.user?.rol === "admin") ? "(Admin)" : "(Judicante)";
      
      const entradaHistorial = `[${fechaFormateada}] ${prefijoActor}: ${nuevoMotivo}`;

      // Concatenamos con el texto existente para que las observaciones previas queden fijas
      const motivoAcumulado = tarea.motivo_rechazo 
        ? `${tarea.motivo_rechazo}\n\n${entradaHistorial}`
        : entradaHistorial;

      updateOps.$set.motivo_rechazo = motivoAcumulado;

      updateOps.$push = {
        observaciones_rechazo: {
          motivo: nuevoMotivo,
          fecha: new Date(),
          creadoPor: req.user?.sub || "Usuario"
        }
      };
    }
    const actualizada = await Tarea.findByIdAndUpdate(
      req.params.id,
      updateOps, // <--- Pasar el objeto completo con $set y $push
      { new: true, runValidators: true }
    );
    return res.status(200).json({
      mensaje: "Tarea actualizada correctamente",
      data: actualizada
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /tasks2/:id
 * Solo el creador o admin pueden eliminar.
 */
const eliminar = async (req, res, next) => {
  try {
    const tarea = await Tarea.findById(req.params.id);
    if (!tarea) throw new ApiError("Tarea no encontrada", 404);

    const esAdmin = req.user?.tipo_usuario === "administrador" || req.user?.rol === "admin";
    if (!esAdmin && tarea.creadoPor !== req.user.sub) {
      throw new ApiError("No tienes permiso para eliminar esta tarea", 403);
    }

    await tarea.deleteOne();
    return res.status(200).json({ mensaje: "Tarea eliminada correctamente" });
  } catch (error) {
    next(error);
  }
};

module.exports = { listar, obtenerPorId, crear, actualizar, eliminar };
