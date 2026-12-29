export interface SamplePhoto {
  id: string;
  name: string;
  label: string;
  url: string;
}

const base = import.meta.env.BASE_URL || '/';

export const SAMPLE_PHOTOS: SamplePhoto[] = [
  {
    id: 'alpine-lake',
    name: 'alpine-lake',
    label: 'Alpine Sunset',
    url: `${base}samples/alpine-lake.jpg`,
  },
  {
    id: 'scarlet-macaw',
    name: 'scarlet-macaw',
    label: 'Scarlet Macaw',
    url: `${base}samples/scarlet-macaw.jpg`,
  },
  {
    id: 'coastal-lighthouse',
    name: 'coastal-lighthouse',
    label: 'Coastal Lighthouse',
    url: `${base}samples/coastal-lighthouse.jpg`,
  },
  {
    id: 'balloons-canyon',
    name: 'balloons-canyon',
    label: 'Canyon Balloons',
    url: `${base}samples/balloons-canyon.jpg`,
  },
];
