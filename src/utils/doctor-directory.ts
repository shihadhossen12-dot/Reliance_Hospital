type DoctorPhotoSource = {
  nameBn: string;
  nameEn: string | null;
  photo: string;
};

const DOCTOR_PHOTO_DIRECTORY = [
  { file: 'mahbub bappy.jpg', aliases: ['মাহবুব', 'mahbub'] },
  { file: 'punom.jpg', aliases: ['পুনম', 'punom', 'punam'] },
  { file: 'sakera ferdus.jpg', aliases: ['সাকেরা', 'sakera'] },
  { file: 'mustofa jamal.jpg', aliases: ['মোস্তফা জামাল', 'mustofa jamal'] },
  { file: 'motiur rahman.jpg', aliases: ['মতিউর', 'motiur'] },
  { file: 'biplop kumar.jpg', aliases: ['বিপ্লব', 'biplop', 'biplab'] },
  { file: 'harun ur roshid.jpg', aliases: ['হারুন', 'harun'] },
  { file: 'naima billah.jpg', aliases: ['নাঈমা', 'naima'] },
  { file: 'babul.jpg', aliases: ['শফিউল আলম বাবুল', 'বাবুল', 'shafiul alam babul', 'babul'] },
  { file: 'shafi.jpg', aliases: ['শাফী', 'shafi'] },
  { file: 'salma nila.jpg', aliases: ['সালমা', 'nila'] },
  { file: 'hasnat bappi.jpg', aliases: ['হাসনাত', 'hasnat'] },
  { file: 'arif.jpg', aliases: ['আরিফ', 'arif'] },
  { file: 'ripa.jpg', aliases: ['রীপা', 'রিপা', 'ripa'] },
] as const;

function getPhotoOrder(doctor: DoctorPhotoSource): number {
  const searchName = `${doctor.nameBn} ${doctor.nameEn ?? ''}`.toLocaleLowerCase();
  return DOCTOR_PHOTO_DIRECTORY.findIndex(({ aliases }) =>
    aliases.some((alias) => {
      const normalizedAlias = alias.toLocaleLowerCase();
      if (/^[a-z\s]+$/i.test(normalizedAlias)) {
        const escapedAlias = normalizedAlias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(`\\b${escapedAlias}\\b`, 'i').test(searchName);
      }
      return searchName.includes(normalizedAlias);
    }),
  );
}

export function resolveDoctorPhoto<T extends DoctorPhotoSource>(doctor: T): string {
  const photoOrder = getPhotoOrder(doctor);
  return photoOrder >= 0
    ? `/src/assets/images/${encodeURIComponent(DOCTOR_PHOTO_DIRECTORY[photoOrder].file)}`
    : doctor.photo;
}

export function sortDoctorsByPhoto<T extends DoctorPhotoSource>(doctors: T[]): T[] {
  return doctors
    .map((doctor, originalIndex) => ({
      doctor,
      originalIndex,
      photoOrder: getPhotoOrder(doctor),
    }))
    .sort((a, b) => {
      const aOrder = a.photoOrder < 0 ? DOCTOR_PHOTO_DIRECTORY.length : a.photoOrder;
      const bOrder = b.photoOrder < 0 ? DOCTOR_PHOTO_DIRECTORY.length : b.photoOrder;
      return aOrder - bOrder || a.originalIndex - b.originalIndex;
    })
    .map(({ doctor }) => doctor);
}
