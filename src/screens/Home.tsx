import { useNavigate } from 'react-router-dom';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Header } from '../components/Header';
import { Icon } from '../components/Icon';
import { ProgressRing } from '../components/ProgressRing';
import { Tag } from '../components/Tag';
import { ScreenLayout } from './ScreenLayout';
import './Home.css';
import { DOG_PHOTO } from '../dogPhoto';

export interface HomeProps {
  dogName?: string;
  walkedMinutes?: number;
  goalMinutes?: number;
}

export function Home({ dogName = 'Buddy', walkedMinutes = 27, goalMinutes = 45 }: HomeProps) {
  const navigate = useNavigate();
  const progress = goalMinutes > 0 ? (walkedMinutes / goalMinutes) * 100 : 0;
  const left = Math.max(0, goalMinutes - walkedMinutes);

  return (
    <ScreenLayout
      wide
      bodyClassName="home-body"
      header={
        <Header
          subtitle="Tuesday 17 November"
          title={`Good morning, ${dogName}`}
          trailing={<Avatar name={dogName} src={DOG_PHOTO} />}
        />
      }
    >
      <Card eyebrow="Today's walk goal">
        <div className="home-goal">
          <ProgressRing value={progress} centerText={`${walkedMinutes} min`} label={`of ${goalMinutes} min`} />
          <div className="home-goal__text">
            <span className="home-goal__big">{left > 0 ? `${left} min to go` : 'Goal met!'}</span>
            <span className="pp-muted">One more stroll around the park and {dogName} is there.</span>
          </div>
        </div>
      </Card>

      <Card eyebrow="Next meal">
        <div className="home-meal">
          <span className="home-meal__icon">
            <Icon name="bowl" />
          </span>
          <div>
            <h3 className="pp-card__title">Dinner at 6:00 pm</h3>
            <p className="pp-muted">1 cup of kibble, half a carrot</p>
          </div>
        </div>
      </Card>

      <Card tone="tint" eyebrow="Reminder" title="Flea treatment on Friday" trailing={<Tag label="In 3 days" tone="warning" />}>
        <p className="pp-muted">The last one was four weeks ago.</p>
      </Card>

      <div className="home-cta">
        <Button label="Start walk" icon="walk" size="lg" fullWidth onClick={() => navigate('/walk')} />
      </div>
    </ScreenLayout>
  );
}
