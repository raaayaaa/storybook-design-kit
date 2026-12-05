import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Notice } from '../components/Notice';
import { ListRow } from '../components/ListRow';
import { StatTile } from '../components/StatTile';
import { Tag } from '../components/Tag';
import { ScreenLayout } from './ScreenLayout';
import './Profile.css';
import { DOG_PHOTO } from '../dogPhoto';

export interface ProfileProps {
  name?: string;
  breed?: string;
  age?: string;
  weight?: string;
  photo?: string;
  tags?: string[];
  /** Shows the updated message at the top. */
  updated?: boolean;
}

const tagTones = ['brand', 'accent', 'success', 'neutral'] as const;

export function Profile({
  name = 'Buddy',
  breed = 'Labrador',
  age = '4',
  weight = '30',
  photo = DOG_PHOTO,
  tags = ['Loves fetch', 'Good swimmer', 'Vaccinated', 'Shy with cats'],
  updated = false,
}: ProfileProps) {
  return (
    <ScreenLayout header={<Header title="Profile" trailing={<Button label="Edit" variant="ghost" size="sm" to="/profile/edit" />} />}>
      {updated && <Notice title="Profile updated" body="Buddy's details are saved." />}
      <div className="profile-hero">
        <Avatar name={name} src={photo} size="lg" />
        <h2 className="profile-hero__name">{name}</h2>
        <p className="pp-muted">{breed}</p>
      </div>

      <div className="profile-stats">
        <StatTile value={age} unit="yrs" label="Age" tone="tint" />
        <StatTile value={weight} unit="kg" label="Weight" tone="tint" />
        <StatTile value="Good" label="Health" tone="tint" />
      </div>

      <div className="profile-tags">
        {tags.map((tag, i) => (
          <Tag key={tag} label={tag} tone={tagTones[i % tagTones.length]} />
        ))}
      </div>

      <h2 className="pp-section-title">Care</h2>
      <div className="pp-list">
        <ListRow icon="vet" title="Maple Street Vets" subtitle="Next visit Tue 24 Nov" to="/reminders" />
        <ListRow icon="bowl" iconTone="accent" title="Food" subtitle="Twice a day, 1 cup" />
      </div>
    </ScreenLayout>
  );
}
