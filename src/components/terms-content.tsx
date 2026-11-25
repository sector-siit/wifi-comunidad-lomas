// Texto único de los términos: lo comparten la página y el modal del formulario.
export function TermsContent({ titleId }: { titleId?: string }) {
  return (
    <div className="flex flex-col gap-field">
      <h1
        id={titleId}
        className="text-center text-primary font-bold text-2xl leading-[normal]"
      >
        TÉRMINOS Y CONDICIONES DE USO DEL SERVICIO DE PLAZAS Y PARQUES
        CONECTADOS
      </h1>

      <Section
        title="Objeto"
        body={
          <>
            El presente documento establece los términos y condiciones que
            regulan el acceso y uso del servicio de conexión a internet
            inalámbrica (WiFi) gratuito provisto por el Municipio en parques,
            plazas y espacios públicos municipales.
            <br />
            El acceso a la red implica la aceptación plena de estos términos por
            parte del usuario.
          </>
        }
      />

      <Section
        title="Alcance del servicio"
        body={
          <>
            El servicio de WiFi libre tiene como objetivo facilitar el
            acceso a internet en espacios públicos para promover la
            inclusión digital, la comunicación y el uso de servicios
            digitales.
            <br />
            La red estará disponible en los parques y plazas determinados
            por el Municipio y podrá tener limitaciones de velocidad,
            disponibilidad, tiempo de conexión o cantidad de dispositivos
            conectados simultáneamente.
            <br />
            El Municipio podrá modificar, suspender o interrumpir el
            servicio total o parcialmente, en forma temporal o permanente,
            sin necesidad de notificación previa, cuando razones técnicas,
            operativas, de seguridad o de mantenimiento así lo requieran.
          </>
        }
      />

      <Section
        title="Responsabilidad del usuario"
        body={
          <>
            El Municipio no asume responsabilidad alguna por los daños,
            perjuicios o pérdidas que pudieran derivarse directa o
            indirectamente del uso del servicio.
            <br />
            El usuario reconoce que el acceso a internet mediante redes
            públicas implica riesgos inherentes en materia de seguridad
            informática, por lo que acepta utilizar el servicio bajo su
            exclusiva responsabilidad.
            <br />
            El Municipio actúa exclusivamente como proveedor de acceso a
            la red y no ejerce control previo sobre los contenidos que
            circulan a través de internet.
            <br />
            El usuario es el único responsable del uso que realice del
            servicio de WiFi y de los contenidos a los que acceda,
            descargue o comparta a través de la red.
            <br />
            Asimismo, el usuario es responsable de la seguridad de su
            dispositivo, la protección de sus datos personales y la
            información que transmita.
            <br />
            Se recomienda evitar la transmisión de información sensible o
            confidencial a través de redes públicas.
          </>
        }
      />

      <Section
        title="Actividades prohibidas"
        body={
          <>
            Queda expresamente prohibido utilizar el servicio para:
            <ul className="list-disc ps-[27px]">
              <li>
                Acceder, descargar, almacenar o distribuir contenidos
                ilegales, ofensivos, discriminatorios, violentos o que
                vulneren derechos de terceros.
              </li>
              <li>
                Infringir derechos de propiedad intelectual o industrial.
              </li>
              <li>
                Intentar acceder sin autorización a sistemas, redes o
                datos de terceros.
              </li>
              <li>
                Realizar actividades que puedan afectar la seguridad,
                estabilidad o funcionamiento de la red.
              </li>
              <li>
                Difundir virus, malware u otros programas informáticos
                dañinos.
              </li>
              <li>
                Utilizar la red para enviar spam, realizar fraudes o
                suplantación de identidad.
              </li>
              <li>
                Desarrollar actividades comerciales intensivas que afecten
                la disponibilidad del servicio para otros usuarios.
              </li>
            </ul>
          </>
        }
      />

      <Section
        title="Limitación de responsabilidad del Municipio"
        body={
          <>
            El Municipio no será responsable por:
            <ul className="list-disc ps-[27px]">
              <li>Interrupciones, fallas o limitaciones del servicio.</li>
              <li>
                Pérdida de información o daños en dispositivos derivados
                del uso de la red.
              </li>
              <li>
                Contenidos, servicios o sitios web a los que accedan los
                usuarios.
              </li>
              <li>
                Daños o perjuicios derivados del uso indebido del servicio
                por parte de terceros.
              </li>
            </ul>
            <p className="pb-[1lh]">
              El usuario acepta utilizar el servicio bajo su propia y
              exclusiva responsabilidad.
            </p>
          </>
        }
      />

      <Section
        title="Privacidad y tratamiento de datos"
        body={
          <>
            El usuario declara haber sido informado de manera clara,
            expresa y suficiente acerca del tratamiento de sus datos
            personales en el marco del uso del servicio de WiFi público
            provisto por el Municipio. En tal sentido, al acceder y
            utilizar el servicio, el usuario presta su consentimiento
            libre, expreso e informado para que el Municipio recopile,
            registre, almacene, utilice y procese los datos personales y
            datos técnicos de conexión que resulten necesarios para la
            prestación, administración, monitoreo y seguridad del
            servicio.
            <br />
            El usuario acepta que dichos datos podrán incluir información
            de identificación personal, datos de contacto y datos técnicos
            vinculados a la conexión, tales como dirección IP,
            identificador del dispositivo, fecha, hora y duración de la
            conexión, así como cualquier otro dato necesario para la
            correcta operación del sistema.
            <br />
            Asimismo, en caso de implementarse mecanismos de verificación
            de identidad mediante escaneo del Documento Nacional de
            Identidad (DNI) o sistemas de reconocimiento facial u otras
            tecnologías biométricas, el usuario presta su consentimiento
            para el tratamiento de dichos datos con la única finalidad de
            validar su identidad, permitir el acceso al servicio y
            prevenir usos indebidos de la red.
            <br />
            El tratamiento de los datos personales se realizará conforme a
            lo establecido por la Ley 25.326 de Protección de Datos
            Personales y demás normativa aplicable, adoptándose las
            medidas de seguridad necesarias para garantizar su
            confidencialidad e integridad.
            <br />
            El usuario reconoce que podrá ejercer en cualquier momento los
            derechos de acceso, rectificación, actualización y supresión
            de sus datos personales conforme a la normativa vigente.
          </>
        }
      />

      <Section
        title="Modificaciones de los términos y condiciones"
        body="El Municipio se reserva el derecho de modificar los presentes términos y condiciones en cualquier momento, publicando las actualizaciones en los medios que considere pertinentes."
      />

      <Section
        title="Aceptación"
        body="El acceso y uso del servicio de WiFi libre implica la aceptación expresa de los presentes términos y condiciones por parte del usuario."
      />
    </div>
  );
}

function Section({ title, body }: { title: string; body: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-1.5">
      <h2 className="text-primary font-bold text-2xl leading-[normal]">{title}</h2>
      <div className="text-primary font-normal text-lg leading-[normal]">{body}</div>
    </section>
  );
}
