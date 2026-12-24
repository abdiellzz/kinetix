export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      ajustes: {
        Row: {
          inicio: string
          tolerancia_bajo_piso: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          inicio: string
          tolerancia_bajo_piso?: number
          user_id?: string
        }
        Update: {
          inicio?: string
          tolerancia_bajo_piso?: number
          user_id?: string
        }
        Relationships: []
      }
      comentarios: {
        Row: {
          creado_at: string
          entreno_id: string
          id: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creado_at?: string
          entreno_id: string
          id?: string
          texto: string
          user_id?: string
        }
        Update: {
          creado_at?: string
          entreno_id?: string
          id?: string
          texto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comentarios_entreno_id_fkey"
            columns: ["entreno_id"]
            isOneToOne: false
            referencedRelation: "entrenos"
            referencedColumns: ["id"]
          },
        ]
      }
      conversaciones: {
        Row: {
          actualizada_at: string
          created_at: string
          id: string
          titulo: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actualizada_at?: string
          created_at?: string
          id?: string
          titulo?: string | null
          user_id?: string
        }
        Update: {
          actualizada_at?: string
          created_at?: string
          id?: string
          titulo?: string | null
          user_id?: string
        }
        Relationships: []
      }
      documentos: {
        Row: {
          actualizado_at: string
          clave: string
          contenido: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_at?: string
          clave: string
          contenido: NonNullable<Json>
          user_id?: string
        }
        Update: {
          actualizado_at?: string
          clave?: string
          contenido?: NonNullable<Json>
          user_id?: string
        }
        Relationships: []
      }
      ejercicios: {
        Row: {
          activo: boolean
          carga: number | null
          equipo: string | null
          id: string
          musculos_principal: string[]
          musculos_secundarios: string[]
          nombre: string
          nota: string | null
          paso: number
          reps_max: number
          reps_min: number
          series: number
          tipo_medida: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          carga?: number | null
          equipo?: string | null
          id: string
          musculos_principal?: string[]
          musculos_secundarios?: string[]
          nombre: string
          nota?: string | null
          paso?: number
          reps_max: number
          reps_min: number
          series: number
          tipo_medida?: string
          user_id?: string
        }
        Update: {
          activo?: boolean
          carga?: number | null
          equipo?: string | null
          id?: string
          musculos_principal?: string[]
          musculos_secundarios?: string[]
          nombre?: string
          nota?: string | null
          paso?: number
          reps_max?: number
          reps_min?: number
          series?: number
          tipo_medida?: string
          user_id?: string
        }
        Relationships: []
      }
      entreno_notas: {
        Row: {
          actualizado_at: string
          ejercicio_id: string
          entreno_id: string
          id: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_at?: string
          ejercicio_id?: string
          entreno_id: string
          id?: string
          texto: string
          user_id?: string
        }
        Update: {
          actualizado_at?: string
          ejercicio_id?: string
          entreno_id?: string
          id?: string
          texto?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entreno_notas_entreno_id_fkey"
            columns: ["entreno_id"]
            isOneToOne: false
            referencedRelation: "entrenos"
            referencedColumns: ["id"]
          },
        ]
      },
      entrenos: {
        Row: {
          ejercicios: string[] | null
          fecha: string
          id: string
          iniciado_at: string
          nota: string | null
          notas: NonNullable<Json>
          origen: string
          prescripcion: Json | null
          publico: boolean
          sesion_id: string | null
          terminado_at: string | null
          titulo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ejercicios?: string[] | null
          fecha: string
          id?: string
          iniciado_at?: string
          nota?: string | null
          notas?: NonNullable<Json>
          origen?: string
          prescripcion?: Json | null
          publico?: boolean
          sesion_id?: string | null
          terminado_at?: string | null
          titulo: string
          user_id?: string
        }
        Update: {
          ejercicios?: string[] | null
          fecha?: string
          id?: string
          iniciado_at?: string
          nota?: string | null
          notas?: NonNullable<Json>
          origen?: string
          prescripcion?: Json | null
          publico?: boolean
          sesion_id?: string | null
          terminado_at?: string | null
          titulo?: string
          user_id?: string
        }
        Relationships: [
          {
                      foreignKeyName: "entrenos_user_id_sesion_id_fkey"
                      columns: ["user_id", "sesion_id"]
                      isOneToOne: false
                      referencedRelation: "sesiones_plan"
                      referencedColumns: ["user_id", "id"]
                    },
        ]
      }
      mediciones: {
        Row: {
          brazo_der: number | null
          brazo_izq: number | null
          cintura: number | null
          created_at: string
          fecha: string
          hombros: number | null
          id: string
          muslo: number | null
          nota: string | null
          pantorrilla: number | null
          pecho: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          brazo_der?: number | null
          brazo_izq?: number | null
          cintura?: number | null
          created_at?: string
          fecha: string
          hombros?: number | null
          id?: string
          muslo?: number | null
          nota?: string | null
          pantorrilla?: number | null
          pecho?: number | null
          user_id?: string
        }
        Update: {
          brazo_der?: number | null
          brazo_izq?: number | null
          cintura?: number | null
          created_at?: string
          fecha?: string
          hombros?: number | null
          id?: string
          muslo?: number | null
          nota?: string | null
          pantorrilla?: number | null
          pecho?: number | null
          user_id?: string
        }
        Relationships: []
      }
      megusta: {
        Row: {
          creado_at: string
          entreno_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creado_at?: string
          entreno_id: string
          user_id?: string
        }
        Update: {
          creado_at?: string
          entreno_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "megusta_entreno_id_fkey"
            columns: ["entreno_id"]
            isOneToOne: false
            referencedRelation: "entrenos"
            referencedColumns: ["id"]
          },
        ]
      }
      memoria: {
        Row: {
          created_at: string
          hasta: string | null
          id: string
          origen: string
          texto: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hasta?: string | null
          id?: string
          origen?: string
          texto: string
          user_id?: string
        }
        Update: {
          created_at?: string
          hasta?: string | null
          id?: string
          origen?: string
          texto?: string
          user_id?: string
        }
        Relationships: []
      }
      mensajes: {
        Row: {
          contenido: NonNullable<Json>
          conversacion_id: string
          creado_por_servidor: boolean
          created_at: string
          decisiones: NonNullable<Json>
          id: string
          rol: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contenido: NonNullable<Json>
          conversacion_id: string
          creado_por_servidor?: boolean
          created_at?: string
          decisiones?: NonNullable<Json>
          id?: string
          rol: string
          user_id?: string
        }
        Update: {
          contenido?: NonNullable<Json>
          conversacion_id?: string
          creado_por_servidor?: boolean
          created_at?: string
          decisiones?: NonNullable<Json>
          id?: string
          rol?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mensajes_conversacion_id_fkey"
            columns: ["conversacion_id"]
            isOneToOne: false
            referencedRelation: "conversaciones"
            referencedColumns: ["id"]
          },
        ]
      }
      perfiles: {
        Row: {
          bio: string | null
          nombre: string
          publico: boolean
          usuario: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          nombre?: string
          publico?: boolean
          usuario: string
          user_id?: string
        }
        Update: {
          bio?: string | null
          nombre?: string
          publico?: boolean
          usuario?: string
          user_id?: string
        }
        Relationships: []
      }
      peso: {
        Row: {
          created_at: string
          fecha: string
          id: string
          lb: number
          nota: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          fecha: string
          id?: string
          lb: number
          nota?: string | null
          user_id?: string
        }
        Update: {
          created_at?: string
          fecha?: string
          id?: string
          lb?: number
          nota?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rutina_series: {
        Row: {
          carga: number | null
          descanso_seg: number | null
          id: string
          linea_id: string
          orden: number
          reps_max: number | null
          reps_min: number | null
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carga?: number | null
          descanso_seg?: number | null
          id?: string
          linea_id: string
          orden: number
          reps_max?: number | null
          reps_min?: number | null
          tipo?: string
          user_id?: string
        }
        Update: {
          carga?: number | null
          descanso_seg?: number | null
          id?: string
          linea_id?: string
          orden?: number
          reps_max?: number | null
          reps_min?: number | null
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rutina_series_linea_id_fkey"
            columns: ["linea_id"]
            isOneToOne: false
            referencedRelation: "sesion_ejercicios"
            referencedColumns: ["linea_id"]
          },
        ]
      },
      seguidores: {
        Row: {
          creado_at: string
          seguido: string
          seguidor: string
        }
        ComputedFields: never
        Insert: {
          creado_at?: string
          seguido: string
          seguidor?: string
        }
        Update: {
          creado_at?: string
          seguido?: string
          seguidor?: string
        }
        Relationships: []
      }
      series: {
        Row: {
          carga: number | null
          created_at: string
          ejercicio_id: string
          entreno_id: string
          id: string
          item_id: string | null
          nota: string | null
          orden: number
          reps: number
          tipo: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carga?: number | null
          created_at?: string
          ejercicio_id: string
          entreno_id: string
          id?: string
          item_id?: string | null
          nota?: string | null
          orden: number
          reps: number
          tipo?: string
          user_id?: string
        }
        Update: {
          carga?: number | null
          created_at?: string
          ejercicio_id?: string
          entreno_id?: string
          id?: string
          item_id?: string | null
          nota?: string | null
          orden?: number
          reps?: number
          tipo?: string
          user_id?: string
        }
        Relationships: [
          {
                      foreignKeyName: "series_entreno_id_fkey"
                      columns: ["entreno_id"]
                      isOneToOne: false
                      referencedRelation: "entrenos"
                      referencedColumns: ["id"]
                    },
                    {
                      foreignKeyName: "series_user_id_ejercicio_id_fkey"
                      columns: ["user_id", "ejercicio_id"]
                      isOneToOne: false
                      referencedRelation: "ejercicios"
                      referencedColumns: ["user_id", "id"]
                    },
        ]
      }
      sesion_ejercicios: {
        Row: {
          carga: number | null
          descanso_seg: number | null
          ejercicio_id: string
          linea_id: string
          nota: string | null
          orden: number
          paso: number | null
          reps_max: number | null
          reps_min: number | null
          series: number | null
          sesion_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          carga?: number | null
          descanso_seg?: number | null
          ejercicio_id: string
          linea_id?: string
          nota?: string | null
          orden: number
          paso?: number | null
          reps_max?: number | null
          reps_min?: number | null
          series?: number | null
          sesion_id: string
          user_id?: string
        }
        Update: {
          carga?: number | null
          descanso_seg?: number | null
          ejercicio_id?: string
          linea_id?: string
          nota?: string | null
          orden?: number
          paso?: number | null
          reps_max?: number | null
          reps_min?: number | null
          series?: number | null
          sesion_id?: string
          user_id?: string
        }
        Relationships: [
          {
                      foreignKeyName: "sesion_ejercicios_user_id_ejercicio_id_fkey"
                      columns: ["user_id", "ejercicio_id"]
                      isOneToOne: false
                      referencedRelation: "ejercicios"
                      referencedColumns: ["user_id", "id"]
                    },
                    {
                      foreignKeyName: "sesion_ejercicios_user_id_sesion_id_fkey"
                      columns: ["user_id", "sesion_id"]
                      isOneToOne: false
                      referencedRelation: "sesiones_plan"
                      referencedColumns: ["user_id", "id"]
                    },
        ]
      }
      sesiones_plan: {
        Row: {
          archivada: boolean
          carpeta: string | null
          descanso_defecto_seg: number
          dia: number | null
          dias: number[] | null
          equipo: string | null
          favorita: boolean
          id: string
          modo_progresion: string
          nombre: string
          nota: string | null
          objetivo: string | null
          orden: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archivada?: boolean
          carpeta?: string | null
          descanso_defecto_seg?: number
          dia?: number | null
          dias?: number[] | null
          equipo?: string | null
          favorita?: boolean
          id: string
          modo_progresion?: string
          nombre: string
          nota?: string | null
          objetivo?: string | null
          orden: number
          user_id?: string
        }
        Update: {
          archivada?: boolean
          carpeta?: string | null
          descanso_defecto_seg?: number
          dia?: number | null
          dias?: number[] | null
          equipo?: string | null
          favorita?: boolean
          id?: string
          modo_progresion?: string
          nombre?: string
          nota?: string | null
          objetivo?: string | null
          orden?: number
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      cargar_feed_entrenos: {
        Args: Record<PropertyKey, never>
        Returns: {
          ejercicios: string[] | null
          fecha: string
          id: string
          iniciado_at: string
          nota: string | null
          publico: boolean
          terminado_at: string | null
          titulo: string
          user_id: string
        }[]
      }
      decidir_mensaje: {
        Args: {
          p_decision: string
          p_mensaje_id: string
          p_tool_use_id: string
        }
        Returns: Json
      }
      obtener_prescripcion_entreno: {
        Args: { p_entreno_id: string }
        Returns: Json
      }
      guardar_rutina: {
        Args: { p_rutina: Json }
        Returns: string
      }
      obtener_series_feed: {
        Args: { p_entreno_ids: string[] }
        Returns: {
          carga: number | null
          ejercicio_id: string
          entreno_id: string
          orden: number
          reps: number
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
